// Offline tests: execute the actual API service with mocked fetch.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
const source = await readFile(new URL('../src/services/api.js', import.meta.url), 'utf8');
const {askAgent, askAssistant} = await import('data:text/javascript;base64,' + Buffer.from(source.replace('import.meta.env.VITE_API_URL', 'undefined')).toString('base64'));
const normalizer = await readFile(new URL('../src/utils/normalizeMarkdown.js', import.meta.url), 'utf8');
const {normalizeMarkdown} = await import('data:text/javascript;base64,' + Buffer.from(normalizer).toString('base64'));
const table={title:'Columns',columns:['name','type'],rows:[['sales','float64']]};
const rec={title:'Sales',chart_type:'line',x_axis:'date',y_axis:'sales',aggregation:'sum',reason:'Trend'};
const mock=(data, status=200)=> {globalThis.fetch=async (url, options)=>({ok:status===200,status,json:async()=>data});};
test('BI structured blocks',async()=>{mock({status:'success',blocks:[{type:'text',content:'Hi'},{type:'metric',label:'sum',value:6},{type:'table',columns:table.columns,rows:table.rows},{type:'chart',title:'Sales',chart_type:'line',x_axis:'date',y_axis:'sales',data:[{date:'today',sales:6}]}],errors:[]}); assert.equal((await askAgent('Hi','sales.csv')).blocks.length,4);});
test('BI rejects ragged table',async()=>{mock({status:'success',blocks:[{type:'table',columns:['a','b'],rows:[[1]]}],errors:[]});await assert.rejects(askAgent('Hi','sales.csv'));});
test('BI error contract',async()=>{mock({status:'error',blocks:[],errors:[{code:'FAIL',message:'failed'}]});assert.equal((await askAgent('Hi','sales.csv')).status,'error');});
test('Yra text',async()=>{mock({response_type:'text',message:'Hi',table:null,recommendations:[]});assert.equal((await askAssistant('Hi','sales.csv')).response_type,'text');});
test('Yra table and recommendation',async()=>{mock({response_type:'table',message:'Hi',table,recommendations:[rec]});const r=await askAssistant('Hi','sales.csv');assert.deepEqual(r.table,table);assert.deepEqual(r.recommendations,[rec]);});
test('Yra old response',async()=>{mock({message:'Hi',recommendations:[rec]});assert.equal((await askAssistant('Hi','sales.csv')).response_type,'recommendations');});
test('Yra invalid enum',async()=>{mock({message:'Hi',recommendations:[{...rec,chart_type:'unknown'}]});await assert.rejects(askAssistant('Hi','sales.csv'));});
test('Yra invalid table',async()=>{mock({message:'Hi',response_type:'table',table:{...table,rows:[[1]]},recommendations:[]});await assert.rejects(askAssistant('Hi','sales.csv'));});
test('Yra inconsistent response',async()=>{mock({message:'Hi',response_type:'recommendations',recommendations:[]});await assert.rejects(askAssistant('Hi','sales.csv'));});
test('Yra HTTP error',async()=>{mock({detail:'Not available'},502);await assert.rejects(askAssistant('Hi','sales.csv'),/Not available/);});
test('Endpoint and request payload separation',async()=>{globalThis.fetch=async(url,options)=>{assert.equal(url,'http://localhost:8000/api/dashboard-assistant/chat');assert.deepEqual(JSON.parse(options.body),{message:'Hello',dataset_id:'sales.csv'});return {ok:true,json:async()=>({message:'Hi',recommendations:[]})};};await askAssistant('Hello','sales.csv');});
test('Markdown table fallback',()=>{assert.equal(normalizeMarkdown('Title\n| A | B |\n| --- | --- |\n| 1 | 2 |'),'Title\n\n| A | B |\n| --- | --- |\n| 1 | 2 |');});

test('Authenticated BI request sends conversation ID and bearer token',async()=>{
  const m=new Map([['insyra.session','session-test']]);
  globalThis.sessionStorage={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
  try{
    globalThis.fetch=async(url,options)=>{assert.equal(options.headers.Authorization,'Bearer session-test');assert.equal(JSON.parse(options.body).conversation_id,'cid');return {ok:true,json:async()=>({status:'success',blocks:[],errors:[]})};};
    await askAgent('Hello','sales.csv','cid');
  } finally {delete globalThis.sessionStorage;}
});
test('Expired token is cleared',async()=>{
  const m=new Map([['insyra.session','session-test']]);
  globalThis.sessionStorage={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
  try {mock({detail:'Expired'},401);await assert.rejects(askAssistant('Hello','sales.csv'));assert.equal(m.has('insyra.session'),false);}
  finally {delete globalThis.sessionStorage;}
});
