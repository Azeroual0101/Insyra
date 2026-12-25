import os
import json
import logging
from dotenv import load_dotenv
from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, ToolMessage, HumanMessage
from langgraph.graph import StateGraph, START, END
from langgraph.prebuilt import ToolNode

from tools.analyse_data import analyse_data
from graph.state import AssistantState
from prompts.system import SYSTEM_PROMPT_ASSISTANT, SYSTEM_PROMPT_RESPONSE
from schemas.response import AssistantResponse
from graph.response_utils import collect_recent, validate_assistant, assistant_fallback

load_dotenv()
logger = logging.getLogger(__name__)
api_key = os.getenv('GROQ_API_KEY')
if not api_key:
    raise ValueError('GROQ_API_KEY is missing')

groq = ChatGroq(model='openai/gpt-oss-20b', temperature=0, api_key=api_key)
tools = [analyse_data]
groq_with_tools = groq.bind_tools(tools)
groq_with_schemas = groq.with_structured_output(AssistantResponse, method='json_schema')
tools_node = ToolNode(tools, handle_tool_errors=True)


def chat_node(state: AssistantState):
    dataset_id = state['dataset_id']
    messages = [SystemMessage(content=SYSTEM_PROMPT_ASSISTANT), SystemMessage(content=f'Selected dataset ID: {dataset_id}' if dataset_id else 'No dataset is currently selected.'), *state['messages']]
    # Without a selected dataset, do not expose analysis tools.
    response = (groq_with_tools if dataset_id else groq).invoke(messages)
    if dataset_id and response.tool_calls:
        # Enforce the selected dataset, regardless of model-generated arguments.
        response = response.model_copy(update={'tool_calls': [
            {**call, 'args': {**call['args'], 'dataset_id': dataset_id}} if call['name'] == 'analyse_data' else call
            for call in response.tool_calls]})
    return {'messages': [response]}


def collect_results_node(state: AssistantState):
    return {'tool_results': state.get('tool_results', []) + collect_recent(state['messages'], ToolMessage)}


def route_after_chat(state: AssistantState):
    return 'tool' if state['dataset_id'] and state['messages'][-1].tool_calls else 'end'


def response_node(state: AssistantState):
    results = state.get('tool_results', [])
    question = next((m.content for m in reversed(state['messages']) if isinstance(m, HumanMessage)), '')
    context = {'question': question, 'dataset_id': state['dataset_id'],
               'draft': state['messages'][-1].content, 'tool_results': results}
    base = [SystemMessage(content=SYSTEM_PROMPT_RESPONSE), HumanMessage(content=json.dumps(context, ensure_ascii=False))]
    for attempt in range(2):
        try:
            messages = base if attempt == 0 else [*base, HumanMessage(content='Previous response failed validation. Use a structured table instead of Markdown, only actual column names, and the correct response_type.')]
            response = validate_assistant(groq_with_schemas.invoke(messages), results, state['dataset_id'])
            return {'final_response': response.model_dump(mode='json')}
        except Exception:
            logger.warning('Dashboard formatter attempt %s failed', attempt + 1, exc_info=True)
    return {'final_response': assistant_fallback(results, state['dataset_id']).model_dump(mode='json')}


workflow = StateGraph(AssistantState)
workflow.add_node('chat', chat_node)
workflow.add_node('tools', tools_node)
workflow.add_node('collect', collect_results_node)
workflow.add_node('formatter', response_node)
workflow.add_edge(START, 'chat')
workflow.add_conditional_edges('chat', route_after_chat, {'tool': 'tools', 'end': 'formatter'})
workflow.add_edge('tools', 'collect')
workflow.add_edge('collect', 'chat')
workflow.add_edge('formatter', END)
assistant_graphe = workflow.compile()
