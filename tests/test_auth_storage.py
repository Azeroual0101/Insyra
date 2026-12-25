"""Actual FastAPI/auth/SQLite routes with graph execution replaced by a deterministic stub."""
import importlib.util, sys, types, uuid, json
from pathlib import Path
from io import BytesIO
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from storage import db

@pytest.fixture
def application(tmp_path,monkeypatch):
    monkeypatch.setattr(db,'DB_PATH',tmp_path/'test.sqlite3')
    class Message:
        def __init__(self,content): self.content=content
    class Graph:
        def __init__(self,kind): self.kind=kind; self.calls=[]
        def invoke(self,state,config):
            owner=db.scoped_owner(); self.calls.append((owner,state))
            if state['dataset_id']: db.dataset(owner,state['dataset_id'],content=True)
            return {'final_response': {'status':'success','blocks':[{'type':'text','content':'Example result'}],'errors':[]} if self.kind=='bi' else {'response_type':'text','message':'Advice','recommendations':[]}}
    bi,assistant=Graph('bi'),Graph('assistant')
    for name in ('langchain_core','langchain_core.messages','graph.agent','graph.assistant'):
        monkeypatch.setitem(sys.modules,name,types.ModuleType(name))
    sys.modules['langchain_core.messages'].HumanMessage=Message
    sys.modules['langchain_core.messages'].AIMessage=Message
    sys.modules['graph.agent'].graph=bi
    sys.modules['graph.assistant'].assistant_graphe=assistant
    spec=importlib.util.spec_from_file_location('_auth_api',Path(__file__).resolve().parents[1]/'backend/main.py')
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    with TestClient(mod.app) as client: yield client,bi,assistant

def account(c,name):
    r=c.post('/api/auth/register',json={'name':name,'email':f'{name}@example.com','password':'strong password 123'})
    assert r.status_code==201,r.text
    x=r.json(); return x['user'],{'Authorization':'Bearer '+x['access_token']}

def upload(c,h):
    r=c.post('/api/upload',headers=h,files={'file':('sales.csv',b'product,sales\na,10\nb,20\n','text/csv')});assert r.status_code==200,r.text;return r.json()['dataset_id']

def test_auth_lifecycle(application):
    c,*_=application
    assert c.get('/api/datasets').status_code==401
    assert c.get('/api/conversations').status_code==401
    assert c.post('/api/chat',json={'message':'Hello'}).status_code==401
    u,h=account(c,'alice')
    assert c.get('/api/auth/me',headers=h).json()==u
    assert c.post('/api/auth/register',json={'name':'Alice','email':'ALICE@example.com','password':'strong password 123'}).status_code==409
    assert c.post('/api/auth/login',json={'email':u['email'],'password':'wrong'}).status_code==401
    assert c.post('/api/auth/login',json={'email':u['email'],'password':'strong password 123'}).status_code==200
    with db.db() as conn:
        row=conn.execute('SELECT password_hash FROM users').fetchone();assert 'strong password' not in row[0]
        assert conn.execute('SELECT token_hash FROM sessions').fetchone()[0]!=h['Authorization'][7:]
    assert c.post('/api/auth/logout',headers=h).status_code==200
    assert c.get('/api/auth/me',headers=h).status_code==401

def test_dataset_and_conversation_isolation(application):
    c,bi,yra=application; alice,ha=account(c,'alice'); bob,hb=account(c,'bob')
    a,b=upload(c,ha),upload(c,hb);assert a!=b
    assert [x['id'] for x in c.get('/api/datasets',headers=ha).json()['datasets']]==[a]
    assert [x['id'] for x in c.get('/api/datasets',headers=hb).json()['datasets']]==[b]
    assert pd.read_csv(BytesIO(db.dataset(alice['id'],a,True)['content'])).sales.sum()==30
    cid=str(uuid.uuid4()); body={'conversation_id':cid,'dataset_id':a,'message':'First'}
    assert c.post('/api/chat',headers=hb,json=body).status_code==404
    assert c.post('/api/dashboard-assistant/chat',headers=hb,json=body).status_code==404
    assert c.post('/api/chat',headers=ha,json=body).status_code==200
    assert c.post('/api/chat',headers=ha,json={**body,'message':'Second'}).status_code==200
    assert len(bi.calls[-1][1]['messages'])==3
    assert bi.calls[-1][1]['messages'][0].content=='First'
    assert c.get('/api/conversations/'+cid,headers=hb).status_code==404
    assert c.post('/api/chat',headers=hb,json={**body,'dataset_id':b}).status_code==404
    assert c.post('/api/dashboard-assistant/chat',headers=ha,json=body).status_code==404
    other=str(uuid.uuid4()); assert c.post('/api/dashboard-assistant/chat',headers=ha,json={**body,'conversation_id':other}).status_code==200
    assert c.get('/api/conversations',headers=hb).json()=={'conversations':[]}
    assert len(c.get('/api/conversations',headers=ha).json()['conversations'])==2
    assert len(c.get('/api/conversations/'+cid,headers=ha).json()['turns'])==2
    assert c.get('/api/conversations/'+other,headers=ha).json()['kind']=='assistant'
    assert db.OWNER.get() is None
    db.init_db() # Restart initialization is idempotent, data survives.
    assert len(db.turns(alice['id'],cid))==2

def test_invalid_upload(application):
    c,*_=application;_,h=account(c,'alice')
    assert c.post('/api/upload',headers=h,files={'file':('bad.txt',b'hello')}).status_code==400
    assert c.post('/api/upload',headers=h,files={'file':('bad.csv',b'')}).status_code==422
    assert c.get('/api/datasets',headers=h).json()=={'datasets':[]}

def test_scope_fails_closed(application):
    c,*_=application; u,h=account(c,'alice'); _,hb=account(c,'bob'); a=upload(c,h)
    with pytest.raises(db.NotFound): db.scoped_owner()
    with db.owner_scope(u['id']): assert db.dataset(db.scoped_owner(),a)['name']=='sales.csv'
    with pytest.raises(db.NotFound): db.dataset(db.session_user(hb['Authorization'][7:])['id'],a)
    assert db.OWNER.get() is None

def test_expiration_and_failed_login_limit(application,monkeypatch):
    c,*_=application; u,h=account(c,'alice')
    with db.db() as conn: conn.execute('UPDATE sessions SET expires_at=0')
    assert c.get('/api/auth/me',headers=h).status_code==401
    with db.db() as conn: conn.execute('INSERT INTO login_limits VALUES(?,?,?)',(u['email'],8,int(db.time.time())+900))
    assert c.post('/api/auth/login',json={'email':u['email'],'password':'strong password 123'}).status_code==429
