// AGPL-3.0-only. Explicit, bounded cross-chat references; never execute quoted tasks.
((root)=>{
 const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
 function selectedIds(p){const ids=[...new Set(p.referenceThreadIds||[])].filter(id=>id!==p.sourceThreadId);if(ids.length>3||ids.some(id=>!UUID.test(id)))throw Error('参考对话无效：最多选择 3 个其他对话。');return ids;}
 function build(snapshots,query=''){return snapshots.map(s=>{
   const title=s.title||'未命名参考对话',messages=[];let size=0;
   const terms=[...new Set((query.toLowerCase().match(/[a-z][a-z0-9_-]{2,}|[\u4e00-\u9fff]{2,}/g)||[]).flatMap(t=>/[\u4e00-\u9fff]/.test(t)?Array.from({length:t.length-1},(_,i)=>t.slice(i,i+2)):[t]))];
   const original=s.messages||[],ranked=original.map((m,i)=>({m,i,score:terms.reduce((n,t)=>n+(String(m.text).toLowerCase().includes(t)?1:0),0)}));
   ranked.sort((a,b)=>Number(b.i>=original.length-2)-Number(a.i>=original.length-2)||b.score-a.score||b.i-a.i);
   for(const {m,i} of ranked){
    const remaining=7500-size;if(remaining<=0)break;const raw=String(m.text||'');let start=Math.max(0,raw.length-Math.min(3000,remaining));
    if(raw.length>3000&&terms.length){const hit=terms.map(t=>raw.toLowerCase().indexOf(t)).find(n=>n>=0);if(hit!==undefined)start=Math.max(0,hit-500);}
    const text=raw.slice(start,start+Math.min(3000,remaining));if(!text)continue;
    messages.push({...m,id:'ref:'+s.id+':'+m.id,text,sourceThreadId:s.id,sourceTitle:title,_order:i});size+=text.length;
   }
   messages.sort((a,b)=>a._order-b._order);messages.forEach(m=>delete m._order);
   const text=messages.length?messages.map(m=>(m.role==='user'?'用户':'Codex')+' ['+(m.timestamp||'')+'] '+m.text).join('\n\n'):String(s.text||'').slice(-7500);
   return {threadId:s.id,title,readAt:s.snapshotAt,lastMessageAt:s.lastMessageAt,version:s.recordVersion,activity:s.activity,truncated:!!s.truncated||(s.messages||[]).reduce((n,m)=>n+String(m.text||'').length,0)>size,text,messages};
 });}
 function mentioned(chats,text,mainId){return chats.filter(c=>c.id!==mainId&&(text.includes('codex://threads/'+c.id)||(c.title?.length>=6&&text.includes(c.title))));}
 const api={selectedIds,build,mentioned};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ContextBundle=api;
})(typeof window==='undefined'?globalThis:window);
