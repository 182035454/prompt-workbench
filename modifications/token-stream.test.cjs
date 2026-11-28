const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
const read=n=>fs.readFileSync(__dirname+'/'+n,'utf8');
function method(source,name,next){const start=source.indexOf('async '+name+'(');return vm.runInNewContext('({'+source.slice(start,source.indexOf('async '+next+'(',start)).replace(/\/\*\*[\s\S]*?\*\//g,'').trim()+'})',{console,Error})[name];}
for(const bundle of ['patched-index.cjs','patched-chunk-2UW5RY7Z.js']){
 test(bundle+' captures usage-only final chunk without summing snapshots',async()=>{
  const fn=method(read(bundle),'doSendMessageStream','sendMessageStreamWithTools');let request,result,output='';
  const fake={createOpenAIInstance:()=>({chat:{completions:{create:async config=>{request=config;return(async function*(){yield{choices:[{delta:{content:'hello'}}],usage:{total_tokens:1}};yield{choices:[],usage:{prompt_tokens:5,completion_tokens:2,total_tokens:7}};})();}}}}),getRequestStyle:()=> 'chat',processStreamContentWithThinkTags:(text,cb)=>cb.onToken(text)};
  await fn.call(fake,[{role:'user',content:'test'}],{modelMeta:{id:'test'}},{includeUsage:true,onToken:t=>output+=t,onComplete:r=>result=r,onError:e=>{throw e;}});
  assert.equal(request.stream_options.include_usage,true);assert.equal(output,'hello');assert.equal(result.metadata.usage.total_tokens,7);
 });
 test(bundle+' captures Responses completed usage',async()=>{
  const source=read(bundle),start=source.indexOf('async sendResponsesMessageStream('),end=source.indexOf('extractResponsesText(outputItems)',start);
  const fn=vm.runInNewContext('({'+source.slice(start,end).trim()+'})').sendResponsesMessageStream;let result;
  const fake={buildResponsesInput:()=>[],normalizeResponsesParams:()=>({}),processStreamContentWithThinkTags:()=>{},extractResponsesReasoning:()=>''};
  const openai={responses:{create:async()=> (async function*(){yield{type:'response.output_text.delta',delta:'hi'};yield{type:'response.completed',response:{usage:{input_tokens:7,output_tokens:3,total_tokens:10}}};})()}};
  await fn.call(fake,openai,[],{modelMeta:{id:'test'}},{onComplete:r=>result=r});assert.equal(result.metadata.usage.total_tokens,10);
 });
}
test('actual main handler and preload forward usage, clean listeners, and opt in per request',async()=>{
 const source=read('patched-main.js'),start=source.indexOf("ipcMain.handle('llm-sendMessageStream',"),end=source.indexOf("ipcMain.handle('llm-sendMessageStreamWithTools',",start);
 let handler,flag;const listeners=new Map(),exposed={};
 vm.runInNewContext(source.slice(start,end),{ipcMain:{handle:(name,fn)=>handler=fn},mainWindow:{isDestroyed:()=>false},llmService:{sendMessageStream:async(m,p,cb)=>{flag=cb.includeUsage;cb.onToken('result');cb.onComplete({metadata:{usage:{prompt_tokens:6,completion_tokens:4,total_tokens:10}}});}},createSuccessResponse:data=>({success:true,data}),createErrorResponse:error=>({success:false,error})});
 const ipc={on:(k,v)=>listeners.set(k,v),removeListener:k=>listeners.delete(k),send(){},invoke:async(name,m,p,id,options)=>handler({sender:{send:(k,data)=>listeners.get(k)?.({},data)}},m,p,id,options)};
 vm.runInNewContext(read('patched-preload.js'),{require:()=>({contextBridge:{exposeInMainWorld:(k,v)=>exposed[k]=v},ipcRenderer:ipc}),window:{localStorage:{getItem:()=>null}},console,setTimeout:()=>0,clearTimeout,process:{platform:'win32'},URL});
 let metadata,text='';await exposed.electronAPI.llm.sendMessageStream([],'m',{onContent:t=>text+=t,onFinish:m=>metadata=m},{includeUsage:true});assert.equal(flag,true);assert.equal(metadata.usage.total_tokens,10);assert.equal(text,'result');assert.equal(listeners.size,0);
 await exposed.electronAPI.llm.sendMessageStream([],'m',{});assert.equal(flag,false);
});
