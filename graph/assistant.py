import os, json
from langchain_core.messages import SystemMessage, ToolMessage, HumanMessage
from dotenv import load_dotenv
from langchain_groq import ChatGroq
from tools.analyse_data import analyse_data
from langgraph.prebuilt import ToolNode
from langgraph.graph import StateGraph, START, END
from graph.state import AssistantState
from prompts.system import SYSTEM_PROMPT_ASSISTANT, SYSTEM_PROMPT_RESPONSE
from schemas.tool_result import ToolResult 
from schemas.response import AssistantResponse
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
groq_with_schemas = groq.with_structured_output(AssistantResponse)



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

    for message in reversed(state["messages"]):
        if not isinstance(message, ToolMessage):
            break

        result = ToolResult.model_validate_json( message.content)
        new_results.append(result.model_dump())
    new_results.reverse()

    return {
        "tool_results": state.get("tool_results", []) + new_results
    }

# This function define the rout after chat node

def route_after_chat(state: AssistantState) -> str:

    last_message = state["messages"][-1]

    if last_message.tool_calls:
        return "tool"

    return "end"


def response_node(state: AssistantState):
    result = state["tool_results"]

    result_json = json.dumps(
        result,
        ensure_ascii=False
    )

    messages = state["messages"]


    messages = [
        SystemMessage(content=SYSTEM_PROMPT_RESPONSE),
        *state["messages"],
        SystemMessage(
            content=f"Dataset analysis results:\n{result_json}"
        )
    ]

    final_resp = groq_with_schemas.invoke(messages)

    return {
        "final_response": final_resp.model_dump(mode="json")
    }


# Initialisation de graphe :
workflow = StateGraph(AssistantState)


# L ajout des nodes dans le workflow

workflow.add_node("chat", chat_node)
workflow.add_node("tools", tools_node)
workflow.add_node("collect",collect_results_node)
workflow.add_node("formatter",response_node)

#Creation de graphe

workflow.add_edge(START,"chat")



workflow.add_conditional_edges(
    "chat",
    route_after_chat,
    {
        "tool" : "tools",
        "end"  : "formatter"
    }
)
workflow.add_edge("tools","collect")
workflow.add_edge("collect", "chat")


workflow.add_edge("formatter",END)

assistant_graphe = workflow.compile()

# while True:
#     usr = input("Me : ")
#     state = AssistantState(
#         messages=[HumanMessage(content=usr)],
#         dataset_id="donnees_ventes.csv",
#         tool_results=[],
#         final_response=None,
#         error=None
#     )
#     response = assistant_graphe.invoke(state)
#     print("Agent : ", response["final_response"]["message"])




