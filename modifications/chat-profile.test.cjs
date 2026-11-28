const {test}=require('node:test');const assert=require('node:assert/strict');
const {profileForChat}=require('./issue-review.js');
test('opening another chat in one project never reuses its draft or profile id',()=>{
 const other={id:'a',sourceThreadId:'chat-a',codexProjectId:'project',background:'共同背景',constraints:'保留原件',goal:'A的要求',generatedPrompt:'A的结果',recentMessages:['A']};
 const p=profileForChat([other],{id:'chat-b',projectId:'project'},'new');
 assert.equal(p.id,'new');assert.equal(p.background,'共同背景');assert.equal(p.goal,undefined);assert.equal(p.generatedPrompt,undefined);assert.equal(p.recentMessages,undefined);assert.equal(other.id,'a');
});
test('returning to a chat restores that chat before looking at project defaults',()=>{
 const a={id:'a',sourceThreadId:'chat-a',codexProjectId:'project',goal:'A'},b={id:'b',sourceThreadId:'chat-b',codexProjectId:'project',goal:'B',generatedPrompt:'B result'};
 assert.deepEqual(profileForChat([a,b],{id:'chat-b',projectId:'project'},'new'),b);
});
