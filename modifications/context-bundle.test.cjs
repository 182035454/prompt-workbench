const {test}=require('node:test'),assert=require('node:assert/strict');
const bundle=require('./context-bundle.js'),review=require('./issue-review.js'),personalizer=require('./codex-personalizer.js'),research=require('./research-assistant.js');
const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
test('reference IDs are explicit, bounded and exclude the main chat',()=>{
 assert.deepEqual(bundle.selectedIds({sourceThreadId:A,referenceThreadIds:[A,B,B]}),[B]);
 assert.throws(()=>bundle.selectedIds({referenceThreadIds:['invalid']}),/无效/);
});
test('references keep source identity and bounded evidence with non-colliding message IDs',()=>{
 const refs=bundle.build([{id:B,title:'执行进度',text:'old',messages:[{id:'m1',text:'旧版本未修好',role:'assistant',timestamp:'2026-01-01'},{id:'m2',text:'新版本声称已经修复，仍待复验',role:'assistant',channel:'commentary',timestamp:'2026-01-02'}],recordVersion:'v2',snapshotAt:'now'}]);
 assert.equal(refs[0].threadId,B);assert.equal(refs[0].messages[0].id,'ref:'+B+':m1');
 const a=review.validateAssessment({status:'claimed_fixed',summary:'待复验',evidence:[{messageId:'ref:'+B+':m2',quote:'已经修复，仍待复验'}]},refs[0].messages);
 assert.equal(a.evidence[0].sourceTitle,'执行进度');assert.equal(a.evidence[0].sourceThreadId,B);
 const large=bundle.build([{id:B,messages:Array.from({length:60},(_,i)=>({id:'m'+i,text:'x'.repeat(2000),timestamp:String(i)}))}]);assert.ok(large[0].text.length<9000);assert.equal(large[0].truncated,true);
});
test('generation and research cache include referenced conversations and explicit web sources',async()=>{
 const p={name:'主项目',goal:'对照制作进度改进问题',conversation:'视频分析',referenceConversations:bundle.build([{id:B,title:'执行进度',text:'最新动作版本 R25，待复验',recordVersion:'v1'}]),webSources:'https://docs.blender.org/manual/en/latest/'};
 const input=JSON.parse(personalizer.buildMessages(p)[1].content);assert.equal(input.referenceConversations[0].threadId,B);assert.match(input.referenceConversations[0].text,/R25/);
 const key=await research.keyFor(p,'m');assert.notEqual(key,await research.keyFor({...p,referenceConversations:bundle.build([{id:B,title:'执行进度',text:'R26',recordVersion:'v2'}])},'m'));
});
