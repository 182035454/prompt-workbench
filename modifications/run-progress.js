// Request lifecycle only; an animated timer does not imply server-side progress.
((root)=>{
 function create({render,now=()=>Date.now(),every=fn=>setInterval(fn,1000),stop=id=>clearInterval(id)}){
  let sequence=0,current=null,timer=null;
  function clear(){if(timer!==null){stop(timer);timer=null;}}
  function emit(){if(!current)return;render({...current,elapsed:Math.floor((now()-current.started)/1000),phaseElapsed:Math.floor((now()-current.phaseStarted)/1000),quietElapsed:Math.floor((now()-current.lastUpdate)/1000)});}
  function finish(id,state,detail){if(!current||current.id!==id||current.state!=='running')return;current={...current,state,detail};clear();emit();}
  return {
   begin(owner){clear();const started=now();current={id:++sequence,owner,state:'running',phase:'queued',detail:'正在准备本次请求…',started,phaseStarted:started,lastUpdate:started};emit();timer=every(()=>{if(current?.state==='running')emit();});return current.id;},
   update(id,phase,detail){if(!current||current.id!==id||current.state!=='running')return;if(phase&&phase!==current.phase){current.phase=phase;current.phaseStarted=now();current.lastUpdate=now();}if(detail&&detail!==current.detail){current.detail=detail;current.lastUpdate=now();}emit();},
   finish,
   cancelSuggestion(){if(current?.state==='running'&&current.owner==='suggestion')finish(current.id,'cancelled','输入或选择已变化，旧请求结果不会应用。');},
   reset(){clear();current=null;render(null);}
  };
 }
 const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RunProgress=api;
})(typeof window==='undefined'?globalThis:window);
