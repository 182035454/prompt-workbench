const {test}=require('node:test');const assert=require('node:assert/strict');
const {parsePlan,prepare,clearCache}=require('./research-assistant.js');
const {buildMessages}=require('./codex-personalizer.js');
const profile={goal:'修复脱手接伞',conversation:'Codex：当前采用手骨绑定，连招未完成。',focusOutput:'手骨绑定'};
const plan={topic:'伞的空间切换',queries:['UE5 Control Rig space switching'],questions:['如何保持切换连续？'],candidateUrls:['https://dev.epicgames.com/documentation/test']};
test('parses a bounded research plan and rejects non-JSON',()=>{
 assert.deepEqual(parsePlan('```json\n'+JSON.stringify(plan)+'\n```').queries,plan.queries);
 assert.throws(()=>parsePlan('我已经查过了'),/检索计划/);
});
test('failed retrieval does not pretend to be learned knowledge, but drafting can continue',async()=>{
 clearCache();const llm={sendMessageStream:async(m,k,cb)=>{cb.onContent(JSON.stringify(plan));cb.onFinish();}};
 const empty=await prepare({research:async()=>({sources:[],searches:[],failures:[{url:'https://x',error:'blocked'}]})},llm,'model',profile);
 assert.equal(empty.verified,false);assert.equal(empty.attempted,true);assert.match(empty.limited,/正文/);assert.equal(empty.failures.length,1);assert.ok(empty.assessment);
 for(const options of [{},{suggestion:true}]){const messages=buildMessages({...profile,research:empty},options);assert.equal(JSON.parse(messages[1].content).research,undefined);assert.doesNotMatch(messages[0].content,/research 是软件实际读取/);}
 const offline=await prepare({research:async()=>{throw Error('资料读取超时或失败，请检查网络后重试。');}},llm,'model',{...profile,goal:'另一个问题'});
 assert.equal(offline.verified,false);assert.match(offline.limited,/超时/);
});
test('an unusable plan still yields a neutral review instead of blocking the draft',async()=>{
 clearCache();let searched=false;const llm={sendMessageStream:async(m,k,cb)=>{cb.onContent('我已经查过了');cb.onFinish();}};
 const result=await prepare({research:async()=>{searched=true;return {sources:[]};}},llm,'model',profile);
 assert.equal(searched,false);assert.equal(result.verified,false);assert.equal(result.assessment.status,'uncertain');assert.match(result.limited,/检索计划/);
});
test('full generation reuses the drafting review within the same chat and sources only',async()=>{
 clearCache();let calls=0;
 const llm={sendMessageStream:async(m,k,cb)=>{calls++;cb.onContent(JSON.stringify(plan));cb.onFinish();}};
 const web={research:async()=>({sources:[{title:'Space Switching',url:plan.candidateUrls[0],excerpt:'x',readAt:'now'}],searches:[]})};
 const base={...profile,sourceThreadId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
 const drafted=await prepare(web,llm,'m',base);assert.equal(calls,1);
 const accepted=await prepare(web,llm,'m',{...base,goal:base.goal+'，请按原片逐段复验。',snapshotVersion:'later'},{reuse:drafted});
 assert.equal(calls,1);assert.equal(accepted.reused,true);assert.equal(accepted.sources.length,1);
 await prepare(web,llm,'m',{...base,goal:'新问题',referenceThreadIds:['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb']},{reuse:drafted});assert.equal(calls,2);
 await prepare(web,llm,'other-model',{...base,goal:'再换'},{reuse:drafted});assert.equal(calls,3);
 await prepare(web,llm,'m',{...base,goal:'强制'},{reuse:drafted,force:true});assert.equal(calls,4);
});
test('a drafting review without readable pages is reused too, instead of paying for a second review',async()=>{
 clearCache();let calls=0,searches=0;
 const llm={sendMessageStream:async(m,k,cb)=>{calls++;cb.onContent(JSON.stringify(plan));cb.onFinish();}};
 const web={research:async()=>{searches++;return {sources:[],searches:[],failures:[]};}};
 const base={...profile,sourceThreadId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
 const drafted=await prepare(web,llm,'m',base);assert.equal(drafted.verified,false);
 const full=await prepare(web,llm,'m',{...base,goal:base.goal+'，继续下一步'},{reuse:drafted});
 assert.equal(calls,1);assert.equal(searches,1);assert.equal(full.reused,true);assert.equal(full.verified,false);assert.ok(full.assessment);
});
test('research cache is scoped to context, model and changed requirements',async()=>{
 clearCache();let calls=0;
 const llm={sendMessageStream:async(m,k,cb)=>{calls++;cb.onContent(JSON.stringify(plan));cb.onFinish({usage:{input_tokens:20,output_tokens:10}});}};
 const web={research:async()=>({sources:[{title:'Space Switching',url:plan.candidateUrls[0],excerpt:'Compensate transforms when switching space.',readAt:'2026-11-13'}],searches:[]})};
 const a=await prepare(web,llm,'m',profile);assert.equal(a.planningUsage.total,30);
 const b=await prepare(web,llm,'m',profile);assert.equal(b.cached,true);assert.equal(calls,1);
 await prepare(web,llm,'m',{...profile,goal:'只检查脚步'});assert.equal(calls,2);
 await prepare(web,llm,'m',{...profile,snapshotVersion:'new-progress'});assert.equal(calls,3);
});
test('both drafting and full optimization receive source excerpts as quoted evidence',()=>{
 const research={sources:[{title:'Official',url:'https://docs.blender.org/manual/test',excerpt:'Influence is animatable.',readAt:'now'}],questions:['验证父子切换'],verified:true};
 for(const options of [{},{suggestion:true}]){const messages=buildMessages({...profile,research},options);const data=JSON.parse(messages[1].content);assert.equal(data.research.sources[0].excerpt,'Influence is animatable.');assert.match(messages[0].content,/资料/);}
});
