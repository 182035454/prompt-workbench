const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
test('actual preload attaches selected project to all optimize and iterate IPC requests',async()=>{
 const exposed={},calls=[];const profile={id:'a',name:'Project_A',conversation:'用户：保留河谷',goal:'修复桥梁'};
 const ipc={invoke:async(...args)=>{calls.push(args);return {success:true,data:'ok'}},on(){},removeListener(){},send(){}};
 const context={require:()=>({contextBridge:{exposeInMainWorld:(k,v)=>exposed[k]=v},ipcRenderer:ipc}),window:{localStorage:{getItem:()=>JSON.stringify({enabled:true,selected:'a',profiles:[profile]})}},console,setTimeout:()=>0,clearTimeout,process:{platform:'win32'},URL};
 vm.runInNewContext(fs.readFileSync(__dirname+'/patched-preload.js','utf8'),context);
 for(const method of ['optimizePrompt','optimizePromptStream']){await exposed.electronAPI.prompt[method]({targetPrompt:'继续',modelKey:'m'},{});assert.ok(calls.at(-1)[1].targetPrompt.includes('Project_A'));}
 for(const method of ['optimizeMessage','optimizeMessageStream']){await exposed.electronAPI.prompt[method]({selectedMessageId:'a',messages:[{id:'a',content:'继续'}]},{});assert.ok(calls.at(-1)[1].messages[0].content.includes('保留河谷'));}
 await exposed.electronAPI.prompt.iteratePrompt('原稿','上一版','更具体','m','t');assert.ok(calls.at(-1)[3].includes('修复桥梁'));
 await exposed.electronAPI.prompt.iteratePromptStream('原稿','上一版','更具体','m','t',{});assert.ok(calls.at(-1)[3].includes('修复桥梁'));
 await exposed.projectCodex.read('abc');assert.equal(calls.at(-1)[0],'project-context-codex');
 await exposed.projectCodex.research({queries:['Control Rig']});assert.equal(calls.at(-1)[0],'project-context-research');
});
