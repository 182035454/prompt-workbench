const {test}=require('node:test');const assert=require('node:assert/strict');
const {buildMessages,suggest,generate,canAcceptSuggestion,createSuggestionSession}=require('./codex-personalizer.js');
const profile={conversation:'用户：修复伞的动作\n助手：已改握持，完整连招仍未完成。',focusOutput:'完整连招未完成。',goal:''};
test('empty composer predicts a next user message from real context',()=>{
 const messages=buildMessages(profile,{suggestion:true});const data=JSON.parse(messages[1].content);
 assert.equal(data.request,'');assert.equal(data.focusOutput,profile.focusOutput);assert.match(messages[0].content,/未完成/);assert.match(messages[0].content,/续写/);
 assert.throws(()=>buildMessages({goal:''},{suggestion:true}),/对话/);
});
test('late suggestions never replace edited input, latest queued draft runs without overlap',async()=>{
 const waiting=[],seen=[],usage=[];let active=0,max=0;
 const session=createSuggestionSession({request:async(data,onUsage)=>{active++;max=Math.max(max,active);await new Promise(r=>waiting.push(r));active--;onUsage({total:1});return data;},onResult:text=>seen.push(text),onUsage:(u,d,current)=>usage.push(current)});
 const first=session.run('old');session.invalidate();session.run('intermediate');session.invalidate();session.run('latest');waiting.shift()();await new Promise(r=>setImmediate(r));waiting.shift()();await first;
 assert.deepEqual(seen,['latest']);assert.deepEqual(usage,[false,true]);assert.equal(max,1);
});
test('dismissal invalidates in-flight suggestion and does not retry a failed request',async()=>{
 let finish;const seen=[];const session=createSuggestionSession({request:()=>new Promise(r=>finish=r),onResult:t=>seen.push(t)});
 const pending=session.run('draft');session.invalidate();finish('stale');await pending;assert.deepEqual(seen,[]);
 let calls=0,errors=0;const failing=createSuggestionSession({request:async()=>{calls++;throw Error('offline');},onError:()=>errors++});await failing.run('draft');assert.equal(calls,1);assert.equal(errors,1);
});
test('completion preserves exact user prefix and usage without requesting twice',async()=>{
 let calls=0,usage;const prefix='我想先解决这个：\n  ';
 const api={sendMessageStream:async(messages,model,cb)=>{calls++;assert.equal(JSON.parse(messages[1].content).request,prefix);cb.onContent('让伞按');cb.onContent('动作离手。');cb.onFinish({usage:{input_tokens:10,output_tokens:3}});}};
 assert.equal(await suggest(api,'m',{...profile,goal:prefix},()=>{},u=>usage=u),prefix+'让伞按动作离手。');assert.equal(calls,1);assert.equal(usage.total,13);
});
test('Tab only accepts a current completed suggestion at the end, never during IME or Shift-Tab',()=>{
 const s={prefix:'继续',text:'继续改好动作',revision:3};
 const base={key:'Tab',value:'继续',start:2,end:2,revision:3};
 assert.equal(canAcceptSuggestion(s,base),true);
 for(const change of [{value:'继续改'},{revision:4},{start:1,end:1},{isComposing:true},{shiftKey:true},{key:'Enter'},{ctrlKey:true}])assert.equal(canAcceptSuggestion(s,{...base,...change}),false);
 assert.equal(canAcceptSuggestion(null,base),false);
});
test('Tab draft and later full optimization are separate requests; edited draft controls full prompt',async()=>{
 const requests=[];const api={sendMessageStream:async(m,k,cb)=>{requests.push(m);cb.onContent(requests.length===1?'先修复完整连招。':'请按原片重做连招，逐段对照检查身体发力与伞的离手轨迹。');cb.onFinish();}};
 const draft=await suggest(api,'m',profile);assert.equal(requests.length,1);
 const edited=draft+'保留现有模型，先只改转体。';const result=await generate(api,'m',{...profile,goal:edited});
 assert.equal(requests.length,2);assert.equal(JSON.parse(requests[1][1].content).request,edited);assert.equal(JSON.parse(requests[1][1].content).focusOutput,profile.focusOutput);
 assert.match(requests[1][0].content,/可观察/);assert.doesNotMatch(requests[1][0].content,/80–220/);assert.match(result,/身体发力/);
});
