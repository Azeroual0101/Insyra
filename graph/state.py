from typing import Annotated, TypedDict, Any
from langgraph.graph.message import add_messages
from langchain_core.messages import AnyMessage


class AgentState(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]
    dataset_id: str | None
    tool_results: list[dict]
    final_response: dict | None



class AssistantState(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]
    dataset_id: str | None
    tool_results: list[dict]

    # Finale Response
    finale_response: dict[str, Any] | None

    # Gestion des erreurs
    error: str | None



