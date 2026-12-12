from fastapi import FastAPI, UploadFile, File, HTTPException
from pydantic import BaseModel
from graph.agent import graph
from graph.assistant import assistant_graphe
from langchain_core.messages import HumanMessage
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
import json 
import os ,shutil


BASE_DIR = Path(__file__).resolve().parent
REG_DIR = BASE_DIR.parent / "register/reg.json"

Upload_DIR = BASE_DIR.parent / "data"




app = FastAPI()

def lire_datasets() -> list[dict]:
    datasets = []

    with open(REG_DIR, "r", encoding="utf-8") as file:
        data = json.load(file)

    for dataset_id, filename in data.items():

        # Ignorer les datasets temporaires
        if Path(filename).parts[0] == "temporary":
            continue

        datasets.append({
            "id": dataset_id,
            "name": filename
        })

    return datasets





app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


#Validation of the user's request
class ChatRequest(BaseModel):
    message: str
    dataset_id: str | None = None






@app.post("/api/chat/")
def  chat(request: ChatRequest):
    message = request.message
    dataset_id = request.dataset_id

    initial_state = {
        "messages": [HumanMessage(content=message)],
        "dataset_id": dataset_id,
        "tool_results": [],
        "final_response": None
    }

    result = graph.invoke(initial_state)
    return result["final_response"]

@app.get("/api/datasets")
def test_app():
    return {"datasets": lire_datasets()}




@app.post("/api/upload")
def upload_datasets(file: UploadFile = File(...)):

    filename = os.path.basename(file.filename or "")

    if not filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Only CSV files are supported"
        )

    Upload_DIR.mkdir(parents=True, exist_ok=True)

    destination = Upload_DIR / filename

    if destination.exists():
        raise HTTPException(
            status_code=409,
            detail="A dataset with this filename already exists"
        )

    try:
        with open(destination, "wb") as output:
            output.write(file.file.read())

        # Read registry
        with open(REG_DIR, "r", encoding="utf-8") as f:
            registry = json.load(f)

        # Use filename as dataset ID
        dataset_id = filename

        # Register dataset
        registry[dataset_id] = filename

        with open(REG_DIR, "w", encoding="utf-8") as f:
            json.dump(registry, f, indent=4, ensure_ascii=False)

        return {
            "dataset_id": dataset_id,
            "filename": filename,
            "message": "Dataset uploaded successfully"
        }

    except Exception as e:
        if destination.exists():
            destination.unlink()

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

    finally:
        file.file.close()

@app.post("/api/dashboard-assistant/chat")
def assistant(request: ChatRequest):
    message = request.message
    dataset_id = request.dataset_id

    AssistantState = {
         "messages": [HumanMessage(content=message)],
         "dataset_id": dataset_id,
         "tool_results": [],
         "final_response" : None,
         "error" : None
    }

    response = assistant_graphe.invoke(AssistantState)
    return response["final_response"]


