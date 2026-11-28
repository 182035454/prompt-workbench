// 复制并回到 Codex、完整提示词历史、快捷起草方向。
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {threadUrl,MAX_URL}=require('./codex-bridge.cjs');
const THREAD='0f1e2d3c-aaaa-4bbb-8ccc-123456789abc';

function mount(profile,hooks={}){
 const elements={},listeners={},timers=[];let saved={selected:profile.id,profiles:[profile],engine:'codex',autoSuggest:false,...hooks.state};const winListeners={};
 function element(id=''){return {id,value:'',textContent:'',hidden:false,disabled:false,checked:false,children:[],dataset:{},style:{},attributes:{},classList:{items:new Set(),toggle(k,force){const on=force===undefined?!this.items.has(k):force;on?this.items.add(k):this.items.delete(k);return on;},remove(k){this.items.delete(k);},contains(k){return this.items.has(k);}},append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},removeAttribute(k){delete this.attributes[k];},addEventListener(k,v){(listeners[id]??={})[k]=v;},get selectedOptions(){return this.children.filter(x=>x.value===this.value).slice(0,1);},focus(){},select(){},setSelectionRange(){},scrollIntoView(){},showModal(){this.open=true;},close(){this.open=false;},click(){return this.onclick?.();}};}
 for(const [,id] of fs.readFileSync(path.join(__dirname,'workspace-studio.html'),'utf8').matchAll(/id="([^"]+)"/g))elements[id]=element(id);
 const root={getElementById:id=>elements[id],querySelectorAll:()=>Object.values(elements),addEventListener:(k,v)=>{listeners.root??={};listeners.root[k]=v;}};
 const document={body:element(),createElement:tag=>({...element(),tagName:String(tag).toUpperCase(),attachShadow:()=>root}),createTextNode:t=>({textContent:t}),getElementById:()=>element(),querySelectorAll:()=>[]};
 const opened=[];
 const window={ContextBundle:require('./context-bundle.js'),RunProgress:require('./run-progress.js'),IssueReview:require('./issue-review.js'),CodexPersonalizer:require('./codex-personalizer.js'),
  ResearchAssistant:{clearCache(){},prepare:async()=>({verified:true,assessment:{status:'uncertain'},sources:[],queries:[]})},matchMedia:()=>({matches:false,addEventListener(){}}),addEventListener:(k,fn)=>{(winListeners[k]??=[]).push(fn);},
  projectCodex:{list:async()=>hooks.chats||[],read:async id=>({id,text:'最新记录',recentReplies:[],messages:[],cwd:'test',includedMessages:1,recordVersion:hooks.readVersion?.()}),...(hooks.stat?{stat:hooks.stat}:{}),cliStatus:async()=>({authenticated:true,models:[{id:'m',name:'M'}],message:'已登录'}),cliCancel:async()=>{},
   cliGenerate:hooks.generate||(async()=>({text:'结果'})),...(hooks.noOpen?{}:{openThread:async(id,prompt)=>{opened.push({id,prompt});if(hooks.openFails)throw Error('没有关联的应用');return {prefilled:hooks.prefilled!==false};}})},electronAPI:{}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'project-panel.js'),'utf8'),{window,document,crypto:require('node:crypto').webcrypto,localStorage:{getItem:()=>JSON.stringify(saved),setItem:(_,v)=>{saved=JSON.parse(v);}},setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},setInterval:()=>1,clearInterval(){},confirm:()=>true,console,Blob,URL});
 return {e:elements,listeners,timers,saved:()=>saved,opened,winListeners};
}
const base={id:'a',name:'项目',sourceThreadId:THREAD,goal:'穿模没解决，请复验',conversation:'记录',generatedPrompt:'第一版',generatedGoal:'穿模没解决，请复验'};

test('thread links only accept a real thread id and drop the prompt when the link would be too long',()=>{
 assert.equal(threadUrl(THREAD).href,'codex://threads/'+THREAD);
 const short=threadUrl(THREAD,'先复验\r\n第三段');assert.equal(short.searchParams.get('prompt'),'先复验\n第三段');
 const long=threadUrl(THREAD,'很长的提示词'.repeat(200));assert.equal(long.searchParams.has('prompt'),false);assert.ok(long.href.length<=MAX_URL);
 for(const bad of ['x','../settings',THREAD+'?prompt=1',THREAD+'/../x',null])assert.throws(()=>threadUrl(bad),/无效/);
});
test('copy-and-return opens the linked Codex chat with the prompt and reports whether it was pre-filled',async()=>{
 const {e,opened}=mount(base);await new Promise(setImmediate);e.fullTab.click();
 assert.equal(e.openCodex.hidden,false);assert.equal(e.copyResult.classList.contains('primary'),false);
 await e.openCodex.click();assert.deepEqual(opened,[{id:THREAD,prompt:'第一版'}]);assert.match(e.status.textContent,/填进输入框/);assert.equal(e.openCodex.disabled,false);
 const long=mount(base,{prefilled:false});await new Promise(setImmediate);long.e.fullTab.click();await long.e.openCodex.click();assert.match(long.e.status.textContent,/Codex/);assert.doesNotMatch(long.e.status.textContent,/填进输入框/);
 const failing=mount(base,{openFails:true});await new Promise(setImmediate);failing.e.fullTab.click();await failing.e.openCodex.click();assert.match(failing.e.status.textContent,/打开 Codex 失败/);
});
test('copy-and-return is hidden without a linked chat and stays a plain copy button',async()=>{
 const {e}=mount({...base,sourceThreadId:undefined});await new Promise(setImmediate);e.fullTab.click();
 assert.equal(e.openCodex.hidden,true);assert.equal(e.copyResult.hidden,false);assert.equal(e.copyResult.classList.contains('primary'),true);
});
test('each generation is kept as a version; edits are saved before regenerating and older versions can be restored',async()=>{
 let n=1;const {e,listeners,saved}=mount(base,{generate:async()=>({text:'第'+(++n)+'版'})});await new Promise(setImmediate);e.modelSelect.value='codex:m';
 await e.generate.click();assert.equal(e.result.value,'第2版');
 let history=saved().profiles[0].promptHistory;assert.deepEqual(history.map(h=>h.text),['第2版','第一版']);assert.equal(e.historyBox.hidden,false);
 e.result.value='第2版（我改过）';listeners.root.input({target:e.result});
 await e.generate.click();history=saved().profiles[0].promptHistory;assert.deepEqual(history.map(h=>h.text),['第3版','第2版（我改过）','第2版','第一版']);assert.equal(history[1].edited,true);
 const older=e.historyList.children.find(item=>item.children[0].children[1].textContent==='第一版');older.children.at(-1).click();
 assert.equal(e.result.value,'第一版');assert.equal(saved().profiles[0].generatedPrompt,'第一版');assert.ok(saved().profiles[0].promptHistory.some(h=>h.text==='第3版'));
 for(let i=0;i<4;i++)await e.generate.click();assert.equal(saved().profiles[0].promptHistory.length,5);
});
test('intent chips set the opening of the draft, start drafting, and toggle off on a second click',async()=>{
 const {e,timers}=mount({id:'a',name:'项目',goal:'',conversation:'记录'});await new Promise(setImmediate);e.modelSelect.value='codex:m';
 const chip=label=>e.intentRow.children.find(c=>c.textContent===label);
 assert.deepEqual(e.intentRow.children.map(c=>c.textContent),['没解决','继续下一步','先复验','解释原因','收尾总结']);
 chip('没解决').click();assert.equal(e.goal.value,'这个问题还没有解决：');assert.equal(chip('没解决').attributes['aria-pressed'],'true');assert.equal(timers.length,1);
 e.goal.value+='伞穿过右臂';chip('先复验').click();assert.equal(e.goal.value,'先不要改，先复验一下：伞穿过右臂');assert.equal(chip('没解决').attributes['aria-pressed'],'false');assert.equal(chip('先复验').attributes['aria-pressed'],'true');
 const before=timers.length;chip('先复验').click();assert.equal(e.goal.value,'伞穿过右臂');assert.equal(chip('先复验').attributes['aria-pressed'],'false');assert.equal(timers.length,before);
});
test('chats without a local record are hidden by default, explained, and never offered as references',async()=>{
 const ok={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',title:'能读',projectId:'p',projectName:'项目',projectOrder:0,cwd:'x',hasRecord:true};
 const gone={id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',title:'只在云端',projectId:'p',projectName:'项目',projectOrder:0,cwd:'x',hasRecord:false};
 const {e,saved}=mount({id:'a',name:'项目',goal:'',conversation:'记录'},{chats:[ok,gone]});await new Promise(setImmediate);
 const ids=()=>e.tree.children.flatMap(s=>s.children).filter(n=>n.dataset?.chatId).map(n=>n.dataset.chatId);
 assert.equal(e.recordOnly.checked,true);assert.deepEqual(ids(),[ok.id]);assert.match(e.listInfo.textContent,/另有 1 个没有本地记录/);
 e.recordOnly.checked=false;e.recordOnly.onchange();assert.deepEqual(ids(),[ok.id,gone.id]);assert.equal(saved().recordOnly,false);
 const goneButton=e.tree.children.flatMap(s=>s.children).find(n=>n.dataset?.chatId===gone.id);assert.match(goneButton.className,/no-record/);assert.ok(goneButton.children.some(c=>c.textContent==='无记录'));
 e.referencesButton.click();assert.deepEqual(e.referenceList.children.map(b=>b.dataset.threadId),[ok.id]);
});
test('intent buttons can be customised in settings, are validated, and can be reset',async()=>{
 const {e,saved}=mount({id:'a',name:'项目',goal:'',conversation:'记录'});await new Promise(setImmediate);
 e.settingsButton.click();assert.match(e.intentConfig.value,/^没解决｜这个问题还没有解决：/);
 e.intentConfig.value='跑测试｜先把测试跑一遍：\n看截图|对照我发的截图检查：';e.intentConfig.onchange();
 assert.deepEqual(e.intentRow.children.map(c=>c.textContent),['跑测试','看截图']);assert.deepEqual(saved().intents.map(x=>x.text),['先把测试跑一遍：','对照我发的截图检查：']);
 e.intentConfig.value='没有分隔符';e.intentConfig.onchange();assert.equal(e.intentMessage.dataset.state,'error');assert.equal(e.intentRow.children.length,2);
 e.intentConfig.value=Array.from({length:9},(_,i)=>'按钮'+i+'｜开头'+i).join('\n');e.intentConfig.onchange();assert.match(e.intentMessage.textContent,/最多 8 个/);
 e.intentReset.click();assert.equal(e.intentRow.children.length,5);assert.equal(saved().intents.length,5);
 const again=mount({id:'a',name:'项目',goal:'',conversation:'记录'},{state:{intents:[{label:'自定义',text:'按我的方式：'}]}});assert.deepEqual(again.e.intentRow.children.map(c=>c.textContent),['自定义']);
});
test('the current chat can be pinned to the top of the navigation and unpinned again',async()=>{
 const chats=Array.from({length:3},(_,i)=>({id:'0000000'+i+'-aaaa-4aaa-8aaa-00000000000'+i,title:'对话'+i,projectId:'p',projectName:'项目',projectOrder:0,cwd:'x',hasRecord:true}));
 const {e,saved}=mount({...base,sourceThreadId:chats[1].id},{chats});await new Promise(setImmediate);
 assert.equal(e.pinChat.disabled,false);assert.equal(e.pinChat.attributes['aria-pressed'],'false');
 e.pinChat.click();assert.deepEqual(saved().pinned,[chats[1].id]);assert.equal(e.pinChat.attributes['aria-pressed'],'true');
 const first=e.tree.children[0];assert.equal(first.dataset.special,'special:pinned');assert.deepEqual(first.children.filter(n=>n.dataset?.chatId).map(n=>n.dataset.chatId),[chats[1].id]);
 e.pinChat.click();assert.deepEqual(saved().pinned,[]);assert.notEqual(e.tree.children[0].dataset.special,'special:pinned');
 const none=mount({...base,sourceThreadId:undefined},{chats});await new Promise(setImmediate);assert.equal(none.e.pinChat.disabled,true);
});
test('with many chats a recently active group lists the five latest across projects, but not while searching',async()=>{
 const now=Math.floor(Date.now()/1000);const chats=Array.from({length:10},(_,i)=>({id:'1000000'+i+'-aaaa-4aaa-8aaa-00000000000'+i,title:'对话'+i,projectId:'p'+(i%3),projectName:'项目'+(i%3),projectOrder:i%3,cwd:'x',hasRecord:true,updated_at:now-i*60}));
 const {e}=mount({id:'a',name:'项目',goal:'',conversation:'记录'},{chats});await new Promise(setImmediate);
 const recent=e.tree.children.find(s=>s.dataset.special==='special:recent');assert.ok(recent);
 assert.deepEqual(recent.children.filter(n=>n.dataset?.chatId).map(n=>n.dataset.chatId),chats.slice(0,5).map(c=>c.id));
 assert.ok(e.tree.children.filter(s=>s.dataset.projectId).every(s=>s.children[0].children[0].className==='group-badge'));
 e.chatSearch.value='对话';e.chatSearch.oninput();assert.ok(!e.tree.children.some(s=>s.dataset.special));
});
test('new progress in Codex is synced automatically, keeping the draft and the visible suggestion',async()=>{
 let version='v2:10:1';const profile={...base,goal:'穿模没解决',snapshotVersion:'v2:10:1',suggestion:{text:'穿模没解决，请复验。',prefix:'穿模没解决',researched:true}};
 const {e,winListeners,saved}=mount(profile,{stat:async()=>({recordVersion:version,hasRecord:true}),readVersion:()=>version});await new Promise(setImmediate);
 const alert=()=>e.selectedMeta.children.find(n=>/有新进度/.test(n.textContent||''));
 e.draftTab.click();assert.equal(e.suggestionBox.hidden,false);
 await winListeners.focus[0]();assert.equal(saved().profiles[0].snapshotVersion,'v2:10:1');
 version='v2:20:2';await winListeners.focus[0]();
 assert.equal(alert(),undefined);assert.equal(saved().profiles[0].snapshotVersion,'v2:20:2');assert.match(e.status.textContent,/已自动同步/);
 assert.equal(e.goal.value,'穿模没解决');assert.equal(e.suggestionBox.hidden,false);assert.equal(e.conversation.value,'最新记录');
});
test('with automatic sync turned off, new progress only shows a prompt and syncs on click',async()=>{
 let version='v2:10:1';const {e,winListeners,saved}=mount({...base,snapshotVersion:'v2:10:1'},{state:{autoSync:false},stat:async()=>({recordVersion:version,hasRecord:true}),readVersion:()=>version});await new Promise(setImmediate);
 const alert=()=>e.selectedMeta.children.find(n=>/有新进度/.test(n.textContent||''));
 assert.equal(e.autoSync.checked,false);
 version='v2:20:2';await winListeners.focus[0]();assert.ok(alert());assert.match(e.status.textContent,/新进度/);assert.equal(saved().profiles[0].snapshotVersion,'v2:10:1');
 await alert().onclick();assert.equal(alert(),undefined);assert.equal(saved().profiles[0].snapshotVersion,'v2:20:2');
 e.autoSync.checked=true;e.autoSync.onchange();assert.equal(saved().autoSync,true);
});
test('while the profile settings are open, new progress waits and is synced after they close',async()=>{
 let version='v2:10:1';const {e,winListeners,saved}=mount({...base,snapshotVersion:'v2:10:1'},{stat:async()=>({recordVersion:version,hasRecord:true}),readVersion:()=>version});await new Promise(setImmediate);
 const alert=()=>e.selectedMeta.children.find(n=>/有新进度/.test(n.textContent||''));
 e.settingsButton.click();assert.equal(e.settingsDialog.open,true);
 version='v2:20:2';await winListeners.focus[0]();assert.ok(alert());assert.equal(saved().profiles[0].snapshotVersion,'v2:10:1');
 e.settingsClose.click();await winListeners.focus[0]();assert.equal(alert(),undefined);assert.equal(saved().profiles[0].snapshotVersion,'v2:20:2');
});
test('writing preferences are saved once and sent with both drafting and full generation, without touching profiles',async()=>{
 const seen=[];const {e,timers,saved}=mount({id:'a',name:'项目',goal:'穿模没解决',conversation:'记录'},{generate:async req=>{seen.push(req.messages);return {text:'，请复验。'};}});await new Promise(setImmediate);e.modelSelect.value='codex:m';
 e.settingsButton.click();e.stylePrefs.value='  先说结论，最多三条。 ';e.stylePrefs.onchange();assert.equal(saved().stylePrefs,'先说结论，最多三条。');
 e.suggestButton.click();timers.at(-1)();for(let i=0;i<4;i++)await new Promise(setImmediate);
 await e.generate.click();
 assert.equal(seen.length,2);for(const m of seen){assert.equal(JSON.parse(m[1].content).preference,'先说结论，最多三条。');assert.match(m[0].content,/preference 是用户长期的写法偏好/);}
 assert.equal(saved().profiles[0].stylePrefs,undefined);
});
test('the full prompt reads as a formatted document and switches to plain editing',async()=>{
 const text='第三段还有两处问题需要处理：\n\n1. 脱手阶段：检查 `nvidia-smi` 输出\n2. 回收阶段：参考 https://example.com/doc\n\n保留：前两段不改。';
 const {e}=mount({...base,generatedPrompt:text});await new Promise(setImmediate);e.fullTab.click();
 const [p1,ol,p2]=e.resultView.children;assert.equal(p1.tagName,'P');assert.equal(ol.tagName,'OL');assert.equal(ol.children.length,2);assert.equal(p2.tagName,'P');
 const li=ol.children[0];assert.equal(li.children[0].className,'label');assert.ok(li.children.some(c=>c.tagName==='CODE'&&c.textContent==='nvidia-smi'));
 assert.ok(ol.children[1].children.some(c=>c.tagName==='A'&&c.textContent==='https://example.com/doc'));
 assert.equal(p2.children[0].className,'label');assert.equal(e.result.hidden,true);assert.equal(e.resultView.hidden,false);
 e.viewEdit.click();assert.equal(e.result.hidden,false);assert.equal(e.resultView.hidden,true);assert.equal(e.result.value,text);
 e.viewRead.click();assert.equal(e.resultView.hidden,false);assert.equal(e.result.hidden,true);
});
test('generation settings live behind one summary button that shows mode, model and effort',async()=>{
 const {e}=mount({id:'a',name:'项目',goal:'',conversation:'记录'},{state:{codexEffort:'low'}});await new Promise(setImmediate);
 e.modelSelect.value='codex:m';e.modelSelect.onchange();
 assert.equal(e.engineSummary.textContent,'Codex · M · 推理低');assert.equal(e.enginePill.dataset.state,'ok');
 assert.equal(e.enginePopover.hidden,true);e.enginePill.click();assert.equal(e.enginePopover.hidden,false);assert.equal(e.enginePill.attributes['aria-expanded'],'true');
 e.configModels.click();assert.equal(e.enginePopover.hidden,true);assert.equal(e.connectionDialog.open,true);
});
