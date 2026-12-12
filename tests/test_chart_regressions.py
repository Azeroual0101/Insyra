"""Offline regression cases reconstructed from the exported chat HTML."""
import importlib.util
import sys
import types
from pathlib import Path
import pandas as pd
import pytest

from graph.chart_intent import chart_intent, chart_parameters
from graph.response_utils import assemble_bi, bi_candidates
from schemas.response import BIFormatPlan, TableData


@pytest.fixture
def sales():
    return pd.DataFrame({'id_vente':['v1','v2','v3'], 'date_vente':['2026-10-02','2026-10-01','2026-10-01'], 'produit':['a','b','a'], 'categorie':['A','B','A'], 'quantite':[1,2,3], 'montant_total_mad':[10.,20.,40.]})


@pytest.fixture
def chart_tool(monkeypatch, sales):
    # Isolate the pandas implementation from unavailable LangChain and disk registry.
    root = Path(__file__).resolve().parents[1]
    for name in ['langchain_core', 'langchain_core.tools', 'tools', 'tools.utils_pilotage', 'tools.utils_pilotage.utils', 'tools.utils_pilotage.exceptions']:
        monkeypatch.setitem(sys.modules, name, types.ModuleType(name))
    sys.modules['langchain_core.tools'].tool = lambda f: f
    sys.modules['tools.utils_pilotage.utils'].read_reg = lambda _: sales.copy()
    for name in ['DatasetNotFoundError','InvalidDatasetPathError','UnsupportedDatasetFormatError']:
        setattr(sys.modules['tools.utils_pilotage.exceptions'], name, type(name,(Exception,),{}))
    spec = importlib.util.spec_from_file_location('_chart_test', root/'tools/generate_chart.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    import json
    return lambda **kw: json.loads(module.generate_chart(dataset_id='test.csv', **kw))


@pytest.mark.parametrize('q', ['can you please me donne une graphe','Create a bar chart that summarizes the dataset','donne moi un graphe en bar'])
def test_generic_chart(q, sales, chart_tool):
    kind = chart_intent(q)
    params = chart_parameters(q, sales, kind)
    assert kind == 'bar' and params['aggregation'] == 'count' and params['x_column'] != 'id_vente'
    result = chart_tool(**params)
    blocks, errors = bi_candidates([result])
    assert not errors and blocks[0].type == 'chart' and sum(p['count'] for p in blocks[0].data) == 3


def test_requested_daily_sum(sales, chart_tool):
    q = 'ok ilustre moi ce la\nLine chart : X = date_vente, Y = somme de montant_total_mad (évolution des ventes)'
    params = chart_parameters(q, sales, chart_intent(q))
    result = chart_tool(**params)
    assert params['aggregation'] == 'sum'
    blocks, errors = bi_candidates([result])
    assert not errors and blocks[0].chart_type == 'line'
    assert blocks[0].data == [{'date_vente':'2026-10-01','sum(montant_total_mad)':60.0},{'date_vente':'2026-10-02','sum(montant_total_mad)':10.0}]


def test_no_hijack_advice_or_unknown_axes(sales):
    assert chart_intent('donne moi les colonne , ou bien des recomendation des graphe') is None
    assert chart_intent('Recommend a bar chart') is None
    q = 'Create a bar chart of revenue by region'
    assert chart_parameters(q, sales, chart_intent(q)) is None
    assert chart_parameters('line chart X=absent Y=quantite', sales, 'line') is None


@pytest.mark.parametrize('agg,expected',[('sum',50.),('avg',25.),('min',10.),('max',40.),('count',2.)])
def test_bar_aggregations(chart_tool, agg, expected):
    r=chart_tool(chart_type='bar',x_column='categorie',y_column='montant_total_mad',aggregation=agg)
    assert r['status']=='success'
    data=r['data']; assert next(p[data['y_axis']] for p in data['data'] if p['categorie']=='A') == expected


def test_scatter_numeric_x(chart_tool):
    r=chart_tool(chart_type='scatter',x_column='quantite',y_column='montant_total_mad')
    assert r['status']=='success' and isinstance(r['data']['data'][0]['quantite'],float)


def test_pie_sum(chart_tool):
    r=chart_tool(chart_type='pie',x_column='categorie',y_column='montant_total_mad',aggregation='sum')
    assert r['status']=='success' and sum(p[r['data']['y_axis']] for p in r['data']['data']) == 70


def test_deduplicate_explanation_table():
    blocks,errors=bi_candidates([{'status':'success','tool_name':'get_dataset_info','data':{'row_count':3,'column_count':1,'columns':['date'],'dtypes':{'date':'str'}}}])
    p=BIFormatPlan(message='Structure',block_indices=[2,2],explanation_table=TableData(columns=['Column name','Type'],rows=[['date','str']]))
    r=assemble_bi(p,blocks,errors)
    assert sum(b.type=='table' for b in r.blocks)==1
