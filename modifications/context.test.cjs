const {test}=require('node:test');
const assert=require('node:assert/strict');
const {enrich,compose}=require('./project-context.cjs');
const profile={name:'青霄',background:'UE5 项目',constraints:'保留 A 路线',acceptance:'正常视角可通行',conversation:'用户：不要浓雾',goal:'修复桥梁'};
test('disabled mode preserves request and empty input validation',()=>{
 const r={targetPrompt:'继续',modelKey:'m'};
 assert.equal(enrich(r,null),r);
 assert.equal(enrich({targetPrompt:''},profile).targetPrompt,'');
});
test('project details and current instruction survive without mutating input',()=>{
 const r={targetPrompt:'继续 {{name}}',modelKey:'m',advancedContext:{tools:[{name:'a'}]}};
 const n=enrich(r,profile);
 for(const x of Object.values(profile)) assert.ok(n.targetPrompt.includes(x));
 assert.ok(n.targetPrompt.includes('{{name}}'));
 assert.equal(r.targetPrompt,'继续 {{name}}');assert.equal(n.modelKey,'m');
 assert.deepEqual(n.advancedContext,r.advancedContext);
});
test('only selected conversation message is enriched',()=>{
 const r={selectedMessageId:'b',messages:[{id:'a',content:'hello'},{id:'b',content:'改进'}]};
 const n=enrich(r,profile);
 assert.equal(n.messages[0].content,'hello');assert.ok(n.messages[1].content.includes('修复桥梁'));
 assert.equal(r.messages[1].content,'改进');
});
test('large context rejected rather than silently truncated',()=>{
 assert.throws(()=>compose('继续',{...profile,conversation:'x'.repeat(60001)}),/60000/);
});
test('different projects never share context',()=>{
 const a=enrich({targetPrompt:'继续'},{name:'A',background:'only-A'});
 const b=enrich({targetPrompt:'继续'},{name:'B',background:'only-B'});
 assert.ok(!b.targetPrompt.includes('only-A'));assert.ok(!a.targetPrompt.includes('only-B'));
});
