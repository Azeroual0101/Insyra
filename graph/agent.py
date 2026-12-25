import os
import json
import logging
import re
from dotenv import load_dotenv
from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, ToolMessage, HumanMessage
from langgraph.graph import StateGraph, START, END
from langgraph.prebuilt import ToolNode

from tools import ALL_TOOLS, generate_chart
from tools.utils_pilotage.utils import read_reg
from graph.chart_intent import chart_intent, chart_parameters, french_question
from prompts.system import SYSTEM_PROMPT_CHAT, SYSTEM_PROMPT_BI_FORMAT
from graph.state import AgentState
from graph.response_utils import collect_recent, bi_candidates, tool_errors, assemble_bi, parse_tool_result
from schemas.response import BIFormatPlan, AgentResponse, TextBlock, ChartBlock

load_dotenv()
logger = logging.getLogger(__name__)
api_key = os.getenv('GROQ_API_KEY')
if not api_key:
    raise ValueError('GROQ_API_KEY is missing')

groq = ChatGroq(model='openai/gpt-oss-20b', temperature=0, api_key=api_key)
groq_with_tools = groq.bind_tools(ALL_TOOLS)
structured_llm = groq.with_structured_output(BIFormatPlan, method='json_schema')
tools_node = ToolNode(ALL_TOOLS, handle_tool_errors=True)


def direct_chart(question, dataset_id):
    """Use actual data for straightforward chart requests, without a formatter LLM."""
    kind = chart_intent(question)
    if not kind or not dataset_id:
        return None
    try:
        params = chart_parameters(question, read_reg(dataset_id), kind)
        if not params:
            return None
        result = parse_tool_result('generate_chart', generate_chart.invoke({'dataset_id': dataset_id, **params}))
        if result['status'] != 'success':
            return None  # Let the agent clarify or report the specific tool error.
        candidates, errors = bi_candidates([result])
        if errors or not candidates:
            return None
        data = result['data']
        fr = french_question(question)
        message = (f"Voici le graphique demandé. Axe X : `{data['x_axis']}` ; axe Y : `{data['y_axis']}`." if fr else
                   f"Here is the requested chart. X axis: `{data['x_axis']}`; Y axis: `{data['y_axis']}`.")
        if kind == 'boxplot':
            message = 'Voici les statistiques de la boîte à moustaches ; le rendu graphique de ce type reste indisponible.' if fr else 'Here are the boxplot statistics; graphical rendering of this type is not yet available.'
        meta = data.get('metadata', {})
        if meta.get('sampled'):
            message += ' Les points sont échantillonnés.' if fr else ' The plotted points are sampled.'
        if meta.get('limited'):
            message += ' Seules les 15 premières catégories sont affichées.' if fr else ' Only the top 15 categories are shown.'
        return AgentResponse(status='success', blocks=[TextBlock(type='text', content=message), *candidates]).model_dump(mode='json')
    except Exception:
        logger.warning('Direct chart preparation failed; using the BI agent', exc_info=True)
        return None


def chatbot_node(state: AgentState):
    dataset_id = state['dataset_id']
    if isinstance(state['messages'][-1], HumanMessage) and (len(state['messages']) == 1 or re.search(r'\bx\s*[:=]', state['messages'][-1].content, re.I)):
        direct = direct_chart(state['messages'][-1].content, dataset_id)
        if direct is not None:
            return {'final_response': direct}
    messages = [SystemMessage(content=SYSTEM_PROMPT_CHAT), SystemMessage(content=f'Selected dataset ID: {dataset_id}' if dataset_id else 'No dataset is currently selected.'), *state['messages']]
    return {'messages': [groq_with_tools.invoke(messages)]}


def collect_results_node(state: AgentState):
    return {'tool_results': state.get('tool_results', []) + collect_recent(state['messages'], ToolMessage)}


def formatter_node(state: AgentState):
    results = state.get('tool_results', [])
    candidates, display_errors = bi_candidates(results)
    errors = tool_errors(results) + display_errors
    question = next((m.content for m in reversed(state['messages']) if isinstance(m, HumanMessage)), '')
    # No tool messages are passed to the schema-only call. JSON is evidence, not instructions.
    context = {'question': question, 'draft': state['messages'][-1].content,
               'tool_results': results,
               'available_blocks': [{'index': i, **b.model_dump(mode='json', exclude={'data', 'rows'})} for i, b in enumerate(candidates)],
               'errors': [e.model_dump() for e in errors]}
    base = [SystemMessage(content=SYSTEM_PROMPT_BI_FORMAT), HumanMessage(content=json.dumps(context, ensure_ascii=False))]
    for attempt in range(2):
        try:
            messages = base if attempt == 0 else [*base, HumanMessage(content='The previous format failed validation. Return a valid plan, use only existing block indices and no Markdown tables.')]
            plan = BIFormatPlan.model_validate(structured_llm.invoke(messages))
            return {'final_response': assemble_bi(plan, candidates, errors).model_dump(mode='json')}
        except Exception:
            logger.warning('BI formatter attempt %s failed', attempt + 1, exc_info=True)
    return {'final_response': assemble_bi(None, candidates, errors).model_dump(mode='json')}


def route_after_chatbot(state: AgentState):
    if state.get('final_response') is not None:
        return 'direct'
    return 'tool' if state['messages'][-1].tool_calls else 'end'


graph_builder = StateGraph(AgentState)
graph_builder.add_node('chatbot', chatbot_node)
graph_builder.add_node('tools', tools_node)
graph_builder.add_node('formatter', formatter_node)
graph_builder.add_node('collect', collect_results_node)
graph_builder.add_edge(START, 'chatbot')
graph_builder.add_conditional_edges('chatbot', route_after_chatbot, {'tool': 'tools', 'end': 'formatter', 'direct': END})
graph_builder.add_edge('tools', 'collect')
graph_builder.add_edge('collect', 'chatbot')
graph_builder.add_edge('formatter', END)
graph = graph_builder.compile()
