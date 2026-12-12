"""Shared response validation; no model or graph initialization in this module."""
import json
import logging
import re

from pydantic import ValidationError
from schemas.response import AgentResponse, AssistantResponse, ChartBlock, ErrorDetail, TableBlock, TextBlock
from schemas.tool_result import ToolResult, ToolError
from graph.block_builder import build_blocks

logger = logging.getLogger(__name__)


def parse_tool_result(name, content, failed=False):
    """ToolNode can return plain error text instead of our ToolResult JSON."""
    try:
        result = ToolResult.model_validate_json(content) if isinstance(content, str) else ToolResult.model_validate(content)
        if failed and result.status != 'error':
            raise ValueError('Tool execution failed')
        if result.tool_name != name:
            raise ValueError('Unexpected tool name')
        return result.model_dump(mode='json')
    except (ValidationError, ValueError, TypeError):
        return ToolResult(status='error', tool_name=name, error=ToolError(
            code='TOOL_EXECUTION_ERROR' if failed else 'INVALID_TOOL_RESULT',
            message=f'{name}: tool execution failed or returned an invalid result.'
        )).model_dump(mode='json')


def collect_recent(messages, tool_message_type):
    results = []
    for message in reversed(messages):
        if not isinstance(message, tool_message_type):
            break
        results.append(parse_tool_result(message.name or 'unknown', message.content,
                                         getattr(message, 'status', None) == 'error'))
    return list(reversed(results))


def tool_errors(results):
    errors = []
    for result in results:
        if result['status'] == 'error':
            error = result.get('error') or {'code': 'TOOL_ERROR', 'message': 'Tool execution failed.'}
            detail = ErrorDetail(**error)
            if detail not in errors:
                errors.append(detail)
    return errors


def bi_candidates(results):
    blocks, errors = [], []
    for result in results:
        try:
            for block in build_blocks(result):
                if block not in blocks:
                    blocks.append(block)
        except (ValidationError, KeyError, TypeError, ValueError):
            logger.warning('Cannot build a BI block from %s', result.get('tool_name'))
            errors.append(ErrorDetail(code='INVALID_TOOL_DATA', message='A tool result could not be displayed.'))
    return blocks, errors


def plain_prose(value):
    """Reject model-generated Markdown pipe tables / raw JSON in prose fields."""
    if re.search(r'^\s*\|?\s*:?-{3,}:?\s*\|\s*:?-{3,}', value.replace("\\n", "\n"), re.M):
        raise ValueError('Use a structured table instead of Markdown in the message')
    if re.search(r'^\s*```(?:json|html|markdown|md)?\s*$', value, re.M | re.I):
        raise ValueError('Do not put a fenced response in prose')
    if value.lstrip().startswith(('{', '[')):
        try:
            json.loads(value)
        except (ValueError, TypeError):
            pass
        else:
            raise ValueError('Do not return JSON inside prose')
    return value


def assemble_bi(plan, candidates, errors):
    blocks = []
    if plan is None:
        blocks.extend(candidates)
        errors = [*errors, ErrorDetail(code='FORMAT_ERROR', message='Unable to format the full answer. Available tool results are shown when possible. Please retry.')]
    else:
        if plan.message.strip():
            blocks.append(TextBlock(type='text', content=plain_prose(plan.message)))
        for index in dict.fromkeys(plan.block_indices):
            if not 0 <= index < len(candidates):
                raise ValueError('Unknown data block index')
            blocks.append(candidates[index])
        if plan.explanation_table is not None:
            table = TableBlock(type='table', **plan.explanation_table.model_dump())
            # Prefer the Python-computed table over a rephrased copy (even if headers differ).
            duplicate = any(isinstance(c, TableBlock) and (c == table or (c.rows == table.rows and len(c.columns) == len(table.columns))) for c in candidates)
            if not duplicate and table.rows:
                blocks.append(table)
            elif duplicate and not any(isinstance(b, TableBlock) and b.rows == table.rows for b in blocks):
                blocks.append(next(c for c in candidates if isinstance(c, TableBlock) and c.rows == table.rows and len(c.columns) == len(table.columns)))
        # Preserve actual data even if the formatter omitted every candidate.
        if candidates and not plan.block_indices:
            blocks.extend(candidates)
        for candidate in candidates:
            if isinstance(candidate, ChartBlock) and candidate not in blocks:
                blocks.append(candidate)
    # Do not display identical blocks. Preserve legitimate empty tool results.
    unique = []
    for block in blocks:
        if block not in unique:
            unique.append(block)
    blocks = unique
    if not blocks and not errors:
        raise ValueError('Empty BI response')
    has_success = bool(candidates) or (not errors and bool(blocks))
    status = 'partial' if errors and has_success else 'error' if errors else 'success'
    return AgentResponse(status=status, blocks=blocks, errors=errors)


def validate_assistant(response, results, dataset_id):
    response = AssistantResponse.model_validate(response)
    plain_prose(response.message)
    for rec in response.recommendations:
        plain_prose(rec.reason)
    analyses = [r['data'] for r in results if r['status'] == 'success' and r['tool_name'] == 'analyse_data'
                and r['data'].get('dataset_overview', {}).get('dataset_id') == dataset_id]
    if response.table is not None and results and not analyses:
        raise ValueError('Cannot display a dataset table after failed analysis')
    if response.recommendations:
        if not analyses:
            raise ValueError('Recommendations require successful analysis of the selected dataset')
        overview = analyses[-1]['dataset_overview']
        columns = set(overview['columns'])
        numeric = set(overview.get('column_types', {}).get('numerical_columns', []))
        for rec in response.recommendations:
            if rec.x_axis not in columns or (rec.y_axis is not None and rec.y_axis not in columns):
                raise ValueError('Recommendation uses an unknown column')
            if rec.chart_type in ('scatter', 'histogram', 'boxplot') and rec.x_axis not in numeric:
                raise ValueError('X must be numerical for this chart')
            if rec.y_axis and (rec.chart_type in ('scatter', 'line') or rec.aggregation in ('sum', 'avg', 'min', 'max')) and rec.y_axis not in numeric:
                raise ValueError('Y must be numerical for this chart/aggregation')
    return response


def assistant_fallback(results, dataset_id):
    """Fail closed: show real schema, never unvalidated advice or raw LLM output."""
    from schemas.response import AssistantTable
    for result in reversed(results):
        if result['status'] != 'success' or result['tool_name'] != 'analyse_data':
            continue
        overview = result['data'].get('dataset_overview', {})
        if overview.get('dataset_id') == dataset_id and overview.get('columns'):
            return AssistantResponse(response_type='table',
                message='La réponse détaillée n’a pas pu être validée. Voici la structure réelle du dataset. Vous pouvez reformuler votre question.',
                table=AssistantTable(title='Structure du dataset', columns=['Colonne', 'Type'],
                    rows=[[c, overview.get('dtypes', {}).get(c)] for c in overview['columns']]))
    return AssistantResponse(response_type='text', message='La réponse n’a pas pu être validée. Veuillez réessayer.')
