'use strict'
// Run the read-only merchant handlers in the visitor's memory. Requests are data only.
async function createEngine(loadPyodide,indexURL,{files,rulesSource,db,counts}){
 const runtime=await loadPyodide({indexURL})
 await runtime.loadPackage('sqlite3')
 const fs=runtime.FS
 fs.mkdirTree('/app/merchant_data')
 fs.mkdirTree('/app/knowledge_base')
 for(const [name,code] of Object.entries(files))fs.writeFile('/app/merchant_data/'+name,code)
 for(const [name,code] of Object.entries(rulesSource))fs.writeFile('/app/knowledge_base/'+name,code)
 fs.writeFile('/app/knowledge_base/merchant_pipeline.db',new Uint8Array(db))
 const start=runtime.runPython(`
import json,sys
from contextlib import closing
sys.path.insert(0,'/app/merchant_data')
import store, pilot, library
agent=pilot.MainWorkstationAgent()
def run_request(line):
    try:
        req=json.loads(line)
        op=req.get('op')
        if op=='search':
            result=library.run(req)
        elif op in ('radar','plan','card','visit','compliance','clarify'):
            result=agent.run(req)
        else:
            raise ValueError('测试版只开放商拓查询、预审、陪练、跟进草稿和方案测算。')
        return json.dumps(result,ensure_ascii=False)
    except ValueError as problem:
        notice=str(problem)
        return json.dumps(dict(ok=False,error='请核对输入的内容和数字。' if notice.isascii() else notice))
    except Exception:
        return json.dumps(dict(ok=False,error='本次任务未完成，请核对门店和输入条件。'))
with closing(store.connect()) as db:
    assert db.execute('pragma query_only').fetchone()[0]==1
    assert db.execute('pragma quick_check').fetchone()[0]=='ok'
    counts={t:db.execute('select count(*) from '+t).fetchone()[0] for t in [*store.TABLES,'kb_chunks']}
    counts['rules']=len(list(store.rule_chunks()))
json.dumps(counts)
`)
 const got=JSON.parse(start)
 if(Object.keys(counts).some(k=>counts[k]!==got[k]))throw Error('data inventory mismatch')
 const run=runtime.globals.get('run_request')
 return req=>JSON.parse(run(JSON.stringify(req)))
}
if(typeof module!=='undefined'&&module.exports)module.exports=createEngine
else{
 let pending
 self.onmessage=async({data:{type,id,bundle,req}})=>{
  try{
   if(type==='init'){
    const index=new URL('./py/',self.location.href).href
    importScripts(index+'pyodide.js')
    pending=createEngine(loadPyodide,index,bundle)
    await pending
    self.postMessage({type:'ready'})
   }else{
    const run=await pending
    self.postMessage({id,result:run(req)})
   }
  }catch(error){
   console.error('商拓工具加载或执行错误',String(error.message).slice(-160))
   self.postMessage({type:'failed',id})
  }
 }
}
