"""Convert actual tool output to renderable BI blocks without involving the LLM."""
from schemas.response import ChartBlock, MetricBlock, TableBlock


def table(columns, rows):
    return TableBlock(type='table', columns=columns, rows=rows)


def build_blocks(tool_result: dict):
    if tool_result['status'] != 'success':
        return []
    name, data = tool_result['tool_name'], tool_result['data']
    if name == 'generate_chart':
        return [ChartBlock(type='chart', **{key: data[key] for key in ('chart_type', 'title', 'x_axis', 'y_axis', 'data')})]
    if name == 'filter_dataset':
        return [MetricBlock(type='metric', label='Filtered rows / Lignes filtrées', value=data['row_count']),
                table(['Filtered dataset ID'], [[data['filtered_dataset_id']]])]
    if name == 'aggregate_data':
        value = data['value']
        label = f"{data['operation']}({data['column']})"
        if isinstance(value, dict):
            return [table([data['group_by'], label], [[k, v] for k, v in value.items()])]
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            return [MetricBlock(type='metric', label=label, value=value)]
        return [table([label], [[value]])]
    if name == 'get_dataset_info':
        return [MetricBlock(type='metric', label='Rows / Lignes', value=data['row_count']),
                MetricBlock(type='metric', label='Columns / Colonnes', value=data['column_count']),
                table(['Column', 'Data type'], [[c, data['dtypes'][c]] for c in data['columns']])]
    if name == 'get_statistics':
        stats = data['statistics']
        blocks = []
        if stats['numerical_statistics']:
            keys = ['mean', 'median', 'std', 'min', 'max']
            blocks.append(table(['Column', *keys], [[c, *[s[k] for k in keys]] for c, s in stats['numerical_statistics'].items()]))
        if stats['categorical_statistics']:
            blocks.append(table(['Column', 'Unique count', 'Mode'], [[c, s['unique_count'], s['mode']] for c, s in stats['categorical_statistics'].items()]))
            blocks.append(table(['Column', 'Value', 'Count'], [[c, f['value'], f['count']] for c, s in stats['categorical_statistics'].items() for f in s['top_frequencies']]))
        return blocks
    if name == 'get_missing_values':
        return [MetricBlock(type='metric', label='Missing values / Valeurs manquantes', value=data['total_missing']),
                table(['Column', 'Missing count', 'Missing %'], [[c, s['count'], s['percentage']] for c, s in data['missing_values'].items()])]
    if name == 'list_datasets':
        return [table(['Dataset ID', 'Name'], [[k, v] for k, v in data.items()])]
    return []
