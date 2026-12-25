from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path
from typing import Literal
from uuid import UUID, uuid4
import json, logging, os
import pandas as pd
from fastapi import FastAPI, UploadFile, File, HTTPException, Depends, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator
from schemas.response import AgentResponse, AssistantResponse
from storage import db
from storage.auth import router, current_user
from langchain_core.messages import HumanMessage, AIMessage
from graph.agent import graph
from graph.assistant import assistant_graphe

logger=logging.getLogger(__name__)
@asynccontextmanager
async def lifespan(app):
    db.init_db(); yield
app=FastAPI(lifespan=lifespan)
app.include_router(router)
app.add_middleware(CORSMiddleware,allow_origins=os.getenv('INSYRA_CORS_ORIGINS','http://localhost:5173,http://127.0.0.1:5173').split(','),allow_credentials=False,allow_methods=['GET','POST','OPTIONS'],allow_headers=['Authorization','Content-Type'],expose_headers=['X-Conversation-ID'])

class ChatRequest(BaseModel):
    message:str=Field(min_length=1,max_length=12000)
    dataset_id:str|None=Field(default=None,max_length=128)
    conversation_id:UUID|None=None
    @field_validator('message')
    @classmethod
    def nonempty_message(cls,value):
        if not value.strip(): raise ValueError('Message cannot be blank')
        return value.strip()

def history_messages(turns, dataset_id):
    # Only the most recent exchanges for the current dataset; bounded context.
    result=[]
    for turn in turns:
        if turn['dataset_id']!=dataset_id: continue
        response=turn['response']
        summary=response.get('message') or '\n'.join(b.get('content','') for b in response.get('blocks',[]) if b.get('type')=='text')
        # Keep chart parameters / column names, but not bulk data or old tool calls.
        compact={k:response[k] for k in ('recommendations',) if k in response}
        if 'blocks' in response: compact['blocks']=[{k:v for k,v in b.items() if k not in ('data','rows','content')} for b in response['blocks'] if b.get('type')!='text']
        result.extend([HumanMessage(content=turn['question'][:4000]), AIMessage(content=(summary+'\n'+json.dumps(compact,ensure_ascii=False))[:4000])])
    return result

def run_chat(request,user,kind,response):
    owner=user['id']; cid=str(request.conversation_id or uuid4()); selected=request.dataset_id or None
    try:
        name=db.dataset(owner,selected)['name'] if selected else None
        exists=db.prepare_conversation(owner,cid,kind,selected)
        prior=db.turns(owner,cid,limit=6) if exists else []
    except db.NotFound as e: raise HTTPException(404,str(e)) from e
    state={'messages':[*history_messages(prior,selected),HumanMessage(content=request.message)],'dataset_id':selected,'tool_results':[],'final_response':None}
    if kind=='assistant': state['error']=None
    try:
        with db.owner_scope(owner):
            result=(graph if kind=='bi' else assistant_graphe).invoke(state,config={'recursion_limit':24})
        model=(AgentResponse if kind=='bi' else AssistantResponse).model_validate(result['final_response'])
        db.save_turn(owner,cid,kind,selected,name,request.message,model.model_dump(mode='json'))
        response.headers["X-Conversation-ID"]=cid
        return model
    except db.NotFound as e: raise HTTPException(404,str(e)) from e
    except Exception:
        logger.exception('Agent execution or persistence failed')
        raise HTTPException(502,'Agent could not complete the request. Please retry.')

@app.post('/api/chat/',response_model=AgentResponse)
@app.post('/api/chat',response_model=AgentResponse,include_in_schema=False)
def chat(request:ChatRequest,response:Response,user=Depends(current_user)): return run_chat(request,user,'bi',response)

@app.post('/api/dashboard-assistant/chat',response_model=AssistantResponse)
def assistant(request:ChatRequest,response:Response,user=Depends(current_user)): return run_chat(request,user,'assistant',response)

@app.get('/api/datasets')
def list_datasets(user=Depends(current_user)): return {'datasets':db.datasets(user['id'])}

@app.post('/api/upload')
def upload_datasets(file:UploadFile=File(...),user=Depends(current_user)):
    try:
        filename=Path((file.filename or '').replace('\\','/')).name
        if not filename.lower().endswith('.csv') or len(filename)>255: raise HTTPException(400,'Only CSV files are supported')
        content=file.file.read(db.MAX_UPLOAD+1)
        if len(content)>db.MAX_UPLOAD: raise HTTPException(413,'Maximum dataset size is 20 MiB')
        try: df=pd.read_csv(BytesIO(content))
        except (ValueError,UnicodeError,pd.errors.ParserError) as e: raise HTTPException(422,'Invalid CSV file') from e
        metadata={'row_count':len(df),'column_count':len(df.columns),'columns':df.columns.tolist(),'dtypes':df.dtypes.astype(str).to_dict()}
        dataset_id=db.save_dataset(user['id'],filename,'csv',content,metadata)
        return {'dataset_id':dataset_id,'filename':filename,'message':'Dataset uploaded successfully',**metadata,'size_bytes':len(content),'format':'csv'}
    finally: file.file.close()

@app.get('/api/conversations')
def conversations(kind:Literal['bi','assistant']|None=None,user=Depends(current_user)): return {'conversations':db.list_conversations(user['id'],kind)}

@app.get('/api/conversations/{conversation_id}')
def conversation(conversation_id:UUID,user=Depends(current_user)):
    try:
        cid=str(conversation_id)
        return {**db.conversation(user['id'],cid),'turns':db.turns(user['id'],cid)}
    except db.NotFound as e: raise HTTPException(404,str(e)) from e
