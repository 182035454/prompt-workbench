((root)=>{
 function profileForChat(profiles,chat,newId){
  const exact=profiles.find(p=>p.sourceThreadId===chat.id);if(exact)return {...exact};
  const shared=chat.projectId!=='ungrouped'?profiles.find(p=>p.codexProjectId===chat.projectId):null;
  return {id:newId,...Object.fromEntries(['background','constraints','acceptance'].filter(k=>shared?.[k]).map(k=>[k,shared[k]]))};
 }
 function mergeSnapshot(profile,snapshot){
  const latest=snapshot.recentReplies?.at(-1);
  return {...profile,conversation:snapshot.text,recentReplies:snapshot.recentReplies||[],recentMessages:snapshot.messages||[],focusOutput:profile.focusMode==='pinned'?profile.focusOutput:(latest?.text||''),snapshotAt:snapshot.snapshotAt,snapshotVersion:snapshot.recordVersion,lastMessageAt:snapshot.lastMessageAt,sourceActivity:snapshot.activity,sourceTruncated:!!snapshot.truncated};
 }
 function validateAssessment(raw,messages=[],lang='zh'){
  const en=lang==='en';
  const neutral=en?'The current text record alone cannot confirm this issue is resolved; check it against the latest result.':'仅凭当前文字记录，尚不能确认这个问题已被解决；需要对照最新结果复查。';
  const p=raw&&typeof raw==='object'?raw:{};const validStatus=['supported','claimed_fixed','uncertain'].includes(p.status);
  const evidence=(Array.isArray(p.evidence)?p.evidence:[]).slice(0,4).flatMap(e=>{
   const message=messages.find(m=>m.id===e.messageId);const quote=String(e.quote||'').trim().slice(0,500);
   if(!message||quote.length<4||!message.text.includes(quote))return [];
   return [{messageId:message.id,quote,interpretation:String(e.interpretation||'').slice(0,350),role:message.role,channel:message.channel,timestamp:message.timestamp,sourceThreadId:message.sourceThreadId,sourceTitle:message.sourceTitle}];
  });
  const grounded=validStatus&&evidence.length>0;
  return {status:grounded?p.status:'uncertain',summary:grounded?String(p.summary||neutral).slice(0,700):neutral,evidence,checks:(Array.isArray(p.checks)?p.checks:[]).map(x=>String(x).slice(0,300)).slice(0,4),limitation:en?'This is a review of the chat text; it cannot replace checking screenshots, video or the running result.':'这是对聊天文字记录的核对，不能替代对截图、视频或实际运行画面的检查。'};
 }
 const api={mergeSnapshot,validateAssessment,profileForChat};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.IssueReview=api;
})(typeof window==='undefined'?globalThis:window);
