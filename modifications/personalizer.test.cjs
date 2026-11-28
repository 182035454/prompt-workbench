const {test}=require('node:test');const assert=require('node:assert/strict');
const {buildMessages,generate}=require('./codex-personalizer.js');
const p={name:'锁瞑 UE5',conversation:'用户：不要再做僵硬动作\n助手：已做演示，未完成验收。',goal:'伞不必一直贴手，修复不合理肢体',focusOutput:'本版通过固定手掌约束维持伞的位置。',constraints:'保留原始模型'};
test('context and chosen Codex output are separate data, never generic optimization target',()=>{
 const m=buildMessages(p);assert.equal(m.length,2);assert.equal(m[0].role,'system');assert.equal(m[1].role,'user');
 const data=JSON.parse(m[1].content);assert.equal(data.focusOutput,p.focusOutput);assert.equal(data.request,p.goal);assert.equal(data.conversation,p.conversation);
 assert.ok(!m[0].content.includes(p.goal));assert.ok(m[0].content.includes('不要'));assert.ok(m[0].content.includes('最新'));
});
test('rejects empty request and missing context before any model request',()=>{
 assert.throws(()=>buildMessages({...p,goal:''}),/本轮/);assert.throws(()=>buildMessages({...p,conversation:'',focusOutput:''}),/对话/);
});
test('direct flow sends evidence to selected model and streams the answer without template service',async()=>{
 let captured;const api={sendMessageStream:async(messages,model,cb)=>{captured={messages,model};cb.onContent('请修复');cb.onContent('手部约束。');cb.onFinish();}};
 const result=await generate(api,'model-123',p,()=>{});assert.equal(result,'请修复手部约束。');assert.equal(captured.model,'model-123');assert.equal(JSON.parse(captured.messages[1].content).focusOutput,p.focusOutput);
});
test('stream errors and empty answers are surfaced',async()=>{
 await assert.rejects(generate({sendMessageStream:async(m,k,cb)=>cb.onError(Error('connection failed'))},'m',p),/connection failed/);
 await assert.rejects(generate({sendMessageStream:async()=>{}},'m',p),/未返回/);
});
