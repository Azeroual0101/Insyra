import pytest
from pydantic import ValidationError
from schemas.response import AssistantResponse, AssistantTable, AgentResponse, BIFormatPlan, ChartRecommendation, TableBlock
from graph.response_utils import parse_tool_result, bi_candidates, assemble_bi, tool_errors, validate_assistant, assistant_fallback, plain_prose


def result(name, data):
    return {'tool_name': name, 'status': 'success', 'data': data, 'error': None}


def analysis():
    return result('analyse_data', {'dataset_overview': {'dataset_id': 'sales.csv', 'columns': ['date', 'sales', 'region'], 'dtypes': {'date':'object','sales':'float64','region':'object'}, 'column_types': {'numerical_columns':['sales']}}})


def rec(**kw):
    return dict(title='Sales', chart_type='line', x_axis='date', y_axis='sales', aggregation='sum', reason='Track sales', **{}) | kw


def test_text():
    assert AssistantResponse(response_type='text', message='Hello').model_dump()['table'] is None


def test_table():
    r = AssistantResponse(response_type='table', message='Columns', table=AssistantTable(title='Columns',columns=['name','type'],rows=[['sales','numeric']]))
    assert r.model_dump()['table']['rows'][0][0] == 'sales'


def test_mixed():
    r = AssistantResponse(response_type='table', message='Columns', table=AssistantTable(title='Columns',columns=['name'],rows=[['sales']]), recommendations=[rec()])
    assert len(validate_assistant(r,[analysis()],'sales.csv').recommendations) == 1


@pytest.mark.parametrize('data', [dict(response_type='table',message='x'),dict(response_type='recommendations',message='x'),dict(response_type='text',message='x',recommendations=[rec()]),dict(response_type='text',message=' ')])
def test_inconsistent(data):
    with pytest.raises(ValidationError): AssistantResponse.model_validate(data)


@pytest.mark.parametrize('cls,extra', [(TableBlock,{'type':'table'}),(AssistantTable,{'title':'test'})])
def test_ragged_table(cls,extra):
    with pytest.raises(ValidationError): cls(columns=['a','b'],rows=[[1]],**extra)


@pytest.mark.parametrize('changes',[{'x_axis':'missing'},{'y_axis':'region'},{'chart_type':'scatter','aggregation':'none'}])
def test_recommendation_grounding(changes):
    r = AssistantResponse(response_type='recommendations',message='Try',recommendations=[rec(**changes)])
    with pytest.raises(ValueError): validate_assistant(r,[analysis()],'sales.csv')


def test_no_analysis():
    r = AssistantResponse(response_type='recommendations',message='Try',recommendations=[rec()])
    with pytest.raises(ValueError): validate_assistant(r,[],'sales.csv')
    with pytest.raises(ValueError): validate_assistant(r,[analysis()],'other.csv')


@pytest.mark.parametrize('changes',[{'chart_type':'histogram','y_axis':'sales','aggregation':'none'},{'chart_type':'line','y_axis':None},{'chart_type':'pie','y_axis':None,'aggregation':'sum'},{'chart_type':'invalid'}])
def test_bad_recommendation(changes):
    with pytest.raises(ValidationError): ChartRecommendation.model_validate(rec(**changes))


def test_histogram():
    r=AssistantResponse(response_type='recommendations',message='Try',recommendations=[rec(chart_type='histogram',x_axis='sales',y_axis=None,aggregation='none')])
    assert validate_assistant(r,[analysis()],'sales.csv') == r


def test_fallback():
    assert assistant_fallback([analysis()],'sales.csv').table.rows[1] == ['sales','float64']
    assert assistant_fallback([],'sales.csv').response_type == 'text'


def test_tool_error():
    error = parse_tool_result('get_statistics','Error: invalid file',True)
    assert error['status']=='error'
    assert tool_errors([error])[0].code == 'TOOL_EXECUTION_ERROR'
    assert parse_tool_result('get_statistics','bad JSON')['error']['code']=='INVALID_TOOL_RESULT'


def test_actual_chart_and_metric():
    points=[{'date':'2026-01','sales':123.45},{'date':'2026-02','sales':5}]
    blocks,errors=bi_candidates([result('aggregate_data',{'operation':'sum','column':'sales','value':128.45}), result('generate_chart',{'chart_type':'line','title':'Sales','x_axis':'date','y_axis':'sales','data':points})])
    r=assemble_bi(BIFormatPlan(message='Here are the results.',block_indices=[0]),blocks,errors)
    assert r.status=='success' and r.blocks[1].value==128.45 and r.blocks[2].data==points
    assert AgentResponse.model_validate_json(r.model_dump_json()) == r


def test_invalid_index():
    with pytest.raises(ValueError): assemble_bi(BIFormatPlan(message='Here',block_indices=[2]),[],[])


def test_partial_and_error():
    err=tool_errors([parse_tool_result('x','bad')]); candidates,_=bi_candidates([result('aggregate_data',{'operation':'sum','column':'sales','value':7})]);
    assert assemble_bi(None,candidates,err).status=='partial'
    assert assemble_bi(None,[],err).status=='error'
    assert assemble_bi(None,[],[]).status=='error'


def test_bad_data_does_not_drop_other_results():
    blocks,errs=bi_candidates([result('generate_chart',{}),result('aggregate_data',{'operation':'sum','column':'x','value':4})]); assert blocks[0].value==4 and errs


def test_missing_values():
    blocks,errs=bi_candidates([result('get_missing_values',{'total_missing':3,'missing_values':{'a':{'count':3,'percentage':30.0}}})]); assert not errs and blocks[1].rows==[['a',3,30.0]]


@pytest.mark.parametrize('value',['| a | b |\n| --- | --- |\n| 1 | 2 |','```json\n{}\n```','{"a":1}'])
def test_raw_tables_and_json_rejected(value):
    with pytest.raises(ValueError): plain_prose(value)
