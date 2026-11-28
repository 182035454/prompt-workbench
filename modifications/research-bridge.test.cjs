const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm');
test('research bridge validates sender, uses stdin, and reuses successfully fetched documents',async()=>{
 const handlers={},calls=[];const module={exports:{}};const appPath='C:\\PromptOptimizer\\app.asar';
 const execFile=(exe,args,options,cb)=>{calls.push({exe,args,options});return {stdin:{on(){},end(text){const input=JSON.parse(text);assert.equal(input.queries[0],'UE5 Control Rig');cb(null,JSON.stringify({ok:true,data:{sources:[{url:'https://dev.epicgames.com/documentation/test'}]}}));}}};};
 vm.runInNewContext(fs.readFileSync(__dirname+'/codex-bridge.cjs','utf8'),{module,require:name=>name==='node:child_process'?{execFile}:require(name),process:{env:{LOCALAPPDATA:'C:\\Local'},resourcesPath:'C:\\PromptOptimizer\\resources'},console});
 module.exports.register({handle:(name,handler)=>handlers[name]=handler},{getAppPath:()=>appPath});
 const handler=handlers['project-context-research'],plan={queries:['UE5 Control Rig']};
 await assert.rejects(handler({senderFrame:{url:'https://evil.test/'}},plan),/本软件/);
 const event={senderFrame:{url:'file:///C:/PromptOptimizer/app.asar/web-dist/index.html'}};
 assert.equal((await handler(event,plan)).sources.length,1);assert.equal((await handler(event,plan)).downloadCached,true);assert.equal(calls.length,1);
 assert.equal(calls[0].options.windowsHide,true);assert.equal(calls[0].args.length,1);assert.match(calls[0].args[0],/research_reader\.py$/);
});
