const {test}=require('node:test');const assert=require('node:assert/strict');
const {validateAssessment,mergeSnapshot}=require('./issue-review.js');
const messages=[{id:'m1',role:'assistant',channel:'final',text:'穿模已修好。',timestamp:'old'},{id:'m2',role:'assistant',channel:'commentary',text:'最新回放仍有袖口穿模，正在修改。',timestamp:'new'}];
test('refresh includes latest in-progress reply while preserving user complaint and project constraints',()=>{
 const p=mergeSnapshot({goal:'穿模问题没解决啊',constraints:'保持原造型',focusOutput:'old',focusMode:'latest'}, {id:'thread',text:'new transcript',recentReplies:messages.map(x=>({...x})),messages, snapshotAt:'now',recordVersion:'v2'});
 assert.equal(p.goal,'穿模问题没解决啊');assert.equal(p.constraints,'保持原造型');assert.equal(p.focusOutput,messages[1].text);assert.equal(p.snapshotVersion,'v2');assert.equal(p.recentMessages[1].id,'m2');
 const pinned=mergeSnapshot({focusMode:'pinned',focusOutput:'手动指定'}, {text:'new',recentReplies:messages,messages});assert.equal(pinned.focusOutput,'手动指定');
});
test('assessment evidence must be an exact quote from an identified imported message',()=>{
 const valid=validateAssessment({status:'supported',summary:'记录承认未解决',evidence:[{messageId:'m2',quote:'仍有袖口穿模',interpretation:'仍在修复'}],checks:['复查袖口']},messages);
 assert.equal(valid.status,'supported');assert.equal(valid.evidence[0].timestamp,'new');
 const fake=validateAssessment({status:'supported',summary:'已经检查画面，确定穿模',evidence:[{messageId:'m2',quote:'已看过画面'}]},messages);
 assert.equal(fake.status,'uncertain');assert.equal(fake.evidence.length,0);assert.doesNotMatch(fake.summary,/已经检查画面/);
});
test('a repair claim remains a claim; unknown verdicts do not become verified visual facts',()=>{
 assert.equal(validateAssessment({status:'claimed_fixed',summary:'文字说已修复',evidence:[{messageId:'m1',quote:'穿模已修好。'}]},messages).status,'claimed_fixed');
 assert.equal(validateAssessment({status:'visually_verified',summary:'确定无穿模',evidence:[]},messages).status,'uncertain');
});
