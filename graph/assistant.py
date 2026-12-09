import os
from langchain_core.messages import SystemMessage, ToolMessage
from dotenv import load_dotenv
from langchain_groq import ChatGroq
from tools.analyse_data import analyse_data
from langgraph.prebuilt import ToolNode
from langgraph.graph import StateGraph, START, END
from graph.state import AssistantState
from prompts.system import SYSTEM_PROMPT_ASSISTANT
load_dotenv()

api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("GROQ_API_KEY is missing")


groq = ChatGroq(
    model="openai/gpt-oss-20b",
    temperature=0,
    api_key=api_key

)

tools = [analyse_data]

groq_with_tools = groq.bind_tools(tools)


# 1. La creation de ToolNode qui va executer les tools demander par le Assistant OK 
tools_node =  ToolNode(
    tools,
    handle_tool_errors=True
)


# 2. ChatNode pour recevoir les messages et décider des actions à effectuer.
def chat_node(state: AssistantState):
    dataset_id = state["dataset_id"]

    messages = [
        SystemMessage(content=SYSTEM_PROMPT_ASSISTANT),
        SystemMessage(
            content=f"Selected dataset ID: {dataset_id}"
            if dataset_id
            else "No dataset is currently selected."
        ),
        *state["messages"]
    ]

    #Passe le contenue de message au LLM
    response = groq_with_tools.invoke(messages)

    return{
        "messages": [response]
    }


# 3. collect_results_node est une node qui va nous collecter les resultats fait par un tool


def collect_results_node(state: AssistantState):

    new_results = []