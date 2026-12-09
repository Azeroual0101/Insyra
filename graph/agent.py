
import os
import json
from dotenv import load_dotenv
from langchain_groq import ChatGroq 
from langchain_core.messages import SystemMessage, ToolMessage, AIMessage
from langgraph.graph import StateGraph, START, END
from langgraph.prebuilt import ToolNode

from tools import ALL_TOOLS
from prompts.system import SYSTEM_PROMPT_CHAT
from graph.state import AgentState
from schemas.tool_result import ToolResult

from numbers import Real

from schemas.response import AgentResponse
 
# 1. Environment
load_dotenv()

api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("GROQ_API_KEY is missing")


# 2. Initialize LLM
groq = ChatGroq(
    model="openai/gpt-oss-20b",
    temperature=0,
    api_key=api_key
)


# 3. Bind tools to LLM
groq_with_tools = groq.bind_tools(ALL_TOOLS)
structured_llm = groq.with_structured_output(
    AgentResponse,
    method="json_schema"
)



# 4. Create ToolNode
tools_node = ToolNode(
    ALL_TOOLS,
    handle_tool_errors=True
)




# 5. Chatbot node
def chatbot_node(state: AgentState):
    dataset_id = state["dataset_id"]

    messages = [
        SystemMessage(content=SYSTEM_PROMPT_CHAT),
        SystemMessage(
            content=f"Selected dataset ID: {dataset_id}"
            if dataset_id
            else "No dataset is currently selected."
        ),
        *state["messages"]
    ]

    # Invoke LLM
    response = groq_with_tools.invoke(messages)

    return {
        "messages": [response]
    }




def collect_results_node(state: AgentState):

    new_results = []

    for message in reversed(state["messages"]):

        if not isinstance(message, ToolMessage):
            break

        validated = ToolResult.model_validate_json(
            message.content
        )

        new_results.append(validated.model_dump())

    new_results.reverse()

    return {
        "tool_results": state.get("tool_results", []) + new_results
    }





def formatter_node(state: AgentState):

    tool_results = state["tool_results"]

    tool_results_json = json.dumps(
        tool_results,
        ensure_ascii=False
    )

    last_message = state["messages"][-1]

    prompt = f"""
    Tu es le Formatter de Insyra.
    
    RÈGLES DE RÉDACTION ET DE FORMATAGE :

    - Réponds dans la langue de l'utilisateur.
    - Utilise un français naturel, clair et professionnel.
    - Structure les réponses avec des paragraphes courts.
    - Utilise Markdown uniquement dans les TextBlock.
    - Utilise **texte** pour mettre un élément important en gras.
    - N'utilise pas de triples astérisques (***).
    - Pour une liste, place chaque élément sur une nouvelle ligne.
    - Insère une ligne vide avant une liste Markdown.
    - Évite les titres Markdown inutiles pour les réponses courtes.
    - Ne retourne pas de JSON, HTML ou Markdown brut dans TextBlock
    lorsqu'un MetricBlock, TableBlock ou ChartBlock est plus adapté.
    - Évite de répéter dans un TextBlock toutes les données déjà
    présentes dans un tableau ou une métrique.
    - Pour une question simple, donne une réponse courte et directe.
    Réponse du chatbot :
    {last_message.content}

    Résultats des outils :
    {tool_results_json}

    Transforme les résultats en AgentResponse.

    Règles obligatoires :
    - status doit être "success", "partial" ou "error".
    - blocks doit toujours être une liste.
    - errors doit toujours être une liste.
    - Si aucune erreur n'existe, retourne errors = [].
    - Ne retourne jamais errors = null.
    - N'invente aucune valeur numérique.
    - Utilise uniquement les résultats réels des outils.



    """
    response = structured_llm.invoke(prompt)

    return {
        "final_response": response.model_dump(mode="json")
    }


# 6. Conditional routing
def route_after_chatbot(state: AgentState):

    last_message = state["messages"][-1]

    if last_message.tool_calls:
        return "tool"

    return "end"


# 7. Build graph
graph_builder = StateGraph(AgentState)

graph_builder.add_node(
    "chatbot",
    chatbot_node
)

graph_builder.add_node(
    "tools",
    tools_node
)

graph_builder.add_node(
    "formatter",
    formatter_node
)


graph_builder.add_node(
    "collect",
    collect_results_node
)

# 8. Define edges
graph_builder.add_edge(
    START,
    "chatbot"
)


graph_builder.add_conditional_edges(
    "chatbot",
    route_after_chatbot,
    {
        "tool": "tools",
        "end": "formatter"
    }
)

graph_builder.add_edge(
    "tools",
    "collect"
)

graph_builder.add_edge(
    "collect",
    "chatbot"
)

graph_builder.add_edge(
    "formatter",
    END
)

# 9. Compile graph
graph = graph_builder.compile()


