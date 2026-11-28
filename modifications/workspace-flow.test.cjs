const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function mount(profile={id:'a',name:'测试对话',goal:'穿模没解决',conversation:'上下文',suggestion:{text:'穿模没解决，请连续复验。',prefix:'穿模没解决',researched:true}},chats=[],hooks={}){
 const elements={},listeners={},timers=[];let saved={selected:profile.id,profiles:[profile],engine:hooks.engine||'codex',autoSuggest:false,...hooks.state};
 function element(id=''){return {id,value:'',textContent:'',hidden:false,disabled:false,checked:false,children:[],dataset:{},style:{},attributes:{},classList:{items:new Set(),toggle(k,force){const on=force===undefined?!this.items.has(k):force;on?this.items.add(k):this.items.delete(k);return on;},remove(k){this.items.delete(k);},contains(k){return this.items.has(k);}},append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},setAttribute(k,v){this.attributes[k]=v;},removeAttribute(k){delete this.attributes[k];},addEventListener(k,v){(listeners[id]??={})[k]=v;},get selectedOptions(){return this.children.filter(x=>x.value===this.value).slice(0,1);},focus(){},setSelectionRange(){},scrollIntoView(){},showModal(){this.open=true;},close(){this.open=false;},click(){return this.onclick?.();}};}
 for(const [,id] of fs.readFileSync('workspace-studio.html','utf8').matchAll(/id="([^"]+)"/g))elements[id]=element(id);
 const root={getElementById:id=>elements[id],querySelectorAll:()=>Object.values(elements),addEventListener:(k,v)=>{listeners.root??={};listeners.root[k]=v;}};
 const document={body:element(),createElement:()=>({...element(),attachShadow:()=>root}),createTextNode:t=>({textContent:t}),getElementById:()=>element(),querySelectorAll:()=>hooks.legacyButtons||[]};
 const media={matches:!!hooks.small,addEventListener:(_,fn)=>{listeners.media=fn;}};
 const window={ContextBundle:require('./context-bundle.js'),RunProgress:require('./run-progress.js'),IssueReview:require('./issue-review.js'),CodexPersonalizer:require('./codex-personalizer.js'),ResearchAssistant:{clearCache(){},prepare:hooks.prepare},matchMedia:()=>media,projectCodex:{list:async()=>chats,read:async id=>({id,text:'最新记录 '+id,recentReplies:[{text:'当前进度',channel:'commentary'}],messages:[],cwd:'test',includedMessages:1}),cliStatus:async()=>({authenticated:true,models:hooks.models||[{id:'gpt-6.1-sol',name:'test'}],message:'已登录'}),cliLogin:hooks.login,cliGenerate:hooks.generate,cliCancel:async()=>{hooks.cancelled=(hooks.cancelled||0)+1;}},electronAPI:hooks.electronAPI||{}};
 vm.runInNewContext(fs.readFileSync('project-panel.js','utf8'),{window,document,crypto:require('node:crypto').webcrypto,localStorage:{getItem:()=>JSON.stringify(saved),setItem:(_,v)=>{saved=JSON.parse(v);}},setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},setInterval:()=>1,clearInterval(){},confirm:()=>true,console,Blob,URL});
 return {elements,listeners,saved:()=>saved,timers,media,host:document.body.children[0]};
}
test('one editor accepts the draft in place, and footer actions follow the displayed stage',()=>{
 const {elements:e,saved}=mount();assert.equal(e.suggestionBox.hidden,false);
 e.acceptSuggestion.click();assert.equal(e.goal.value,'穿模没解决，请连续复验。');assert.equal(e.draftPane.hidden,false);assert.equal(e.suggestionBox.hidden,true);assert.equal(saved().profiles[0].goal,e.goal.value);
 e.fullTab.click();assert.equal(e.fullPane.hidden,false);assert.equal(e.suggestButton.hidden,true);assert.equal(e.generate.hidden,true);assert.equal(e.copyResult.hidden,false);assert.equal(e.backToDraft.hidden,false);
 e.backToDraft.click();assert.equal(e.draftPane.hidden,false);assert.equal(e.generate.hidden,false);assert.equal(e.copyResult.hidden,true);assert.equal(e.goal.value,'穿模没解决，请连续复验。');
});
test('settings and evidence drawer do not launch a generation or discard the draft',()=>{
 const {elements:e,timers}=mount();e.settingsButton.click();assert.equal(e.settingsDialog.open,true);e.settingsClose.click();assert.equal(e.settingsDialog.open,false);
 e.contextToggle.click();assert.ok(e.workspace.classList.contains('context-open'));e.contextClose.click();assert.ok(!e.workspace.classList.contains('context-open'));
 assert.equal(e.goal.value,'穿模没解决');assert.equal(timers.length,0);
});
test('switching chats saves current edits and restores each chat without generating or cross-project overwrites',async()=>{
 const chats=['chat-a','chat-b'].map(id=>({id,projectId:'p',projectName:'项目',projectOrder:0,title:id,cwd:'test'}));
 const {elements:e,listeners,saved,timers}=mount({id:'a',sourceThreadId:'chat-a',codexProjectId:'p',name:'项目',goal:'A草稿',generatedPrompt:'A结果',conversation:'A记录'},chats);
 await new Promise(setImmediate);
 const button=id=>e.tree.children.flatMap(section=>section.children).find(n=>n.dataset?.chatId===id);
 await button('chat-b').click();assert.equal(e.goal.value,'');assert.equal(e.result.value,'');assert.equal(saved().profiles.find(p=>p.id==='a').goal,'A草稿');assert.equal(e.suggestButton.disabled,false);
 e.goal.value='B改过的草稿';listeners.root.input({target:e.goal});await button('chat-a').click();
 assert.equal(e.goal.value,'A草稿');assert.equal(e.result.value,'A结果');assert.equal(saved().profiles.find(p=>p.sourceThreadId==='chat-b').goal,'B改过的草稿');assert.equal(timers.length,0);
});
test('draft request visibly enters review and generation, then stops on success',async()=>{
 let releaseReview,releaseModel;
 const review=new Promise(r=>{releaseReview=r;}),model=new Promise(r=>{releaseModel=r;});
 const assessment={status:'uncertain',summary:'需要复验',evidence:[]};
 const {elements:e,timers}=mount({id:'a',name:'项目',goal:'穿模没解决',conversation:'Codex：正在检查。'},[],{
  prepare:async(_web,_llm,_model,_profile,callbacks)=>{callbacks.onPhase('review');callbacks.onStatus('正在逐条核对最新记录，判断你的疑问有什么依据…');await review;callbacks.onPhase('research');callbacks.onStatus('正在查阅官方资料…');return {verified:true,assessment,sources:[],queries:[],questions:[]};},generate:async()=>model
 });
 await new Promise(setImmediate);e.modelSelect.value='codex:test';e.suggestButton.click();timers.at(-1)();await new Promise(setImmediate);
 assert.equal(e.runBanner.hidden,false);assert.equal(e.runBanner.dataset.state,'running');assert.equal(e.editorPanel.attributes['aria-busy'],'true');assert.equal(e.stepReview.dataset.state,'active');assert.match(e.runDetail.textContent,/逐条核对/);
 releaseReview();await new Promise(setImmediate);assert.equal(e.stepGenerate.dataset.state,'active');
 releaseModel({text:'，请连续复验。',usage:{input_tokens:100,output_tokens:20}});await new Promise(setImmediate);
 assert.equal(e.runBanner.dataset.state,'success');assert.equal(e.editorPanel.attributes['aria-busy'],'false');assert.equal(e.suggestionBox.hidden,false);assert.equal(e.runIcon.textContent,'✓');
});
test('full optimization failure replaces spinner with a visible error',async()=>{
 const {elements:e}=mount({id:'a',name:'项目',goal:'穿模没解决',conversation:'正在检查'},[],{prepare:async()=>{throw Error('网络连接失败');}});
 await new Promise(setImmediate);e.modelSelect.value='codex:test';await e.generate.click();
 assert.equal(e.runBanner.dataset.state,'error');assert.match(e.runDetail.textContent,/网络连接失败/);assert.equal(e.editorPanel.attributes['aria-busy'],'false');assert.equal(e.backToDraft.disabled,false);
});
test('navigation closes and reopens explicitly without changing the draft',()=>{
 const {elements:e}=mount();e.navToggle.click();assert.ok(e.workspace.classList.contains('nav-collapsed'));assert.equal(e.navToggle.attributes['aria-expanded'],'false');
 e.navToggle.click();assert.ok(!e.workspace.classList.contains('nav-collapsed'));assert.equal(e.navToggle.attributes['aria-expanded'],'true');
 e.navClose.click();assert.ok(e.workspace.classList.contains('nav-collapsed'));assert.equal(e.goal.value,'穿模没解决');
});
test('connection settings is a dedicated accessible entry, separate from project settings',async()=>{
 const {elements:e,timers}=mount();await new Promise(setImmediate);await e.configModels.click();
 assert.equal(e.connectionDialog.open,true);assert.match(e.codexLoginState.textContent,/已登录/);assert.equal(e.openApiSettings.hidden,false);assert.equal(e.startCodexLogin.hidden,false);
 e.connectionClose.click();assert.equal(e.connectionDialog.open,false);assert.equal(timers.length,0);
});
test('navigation survives window resizing and mobile overlay can be closed',()=>{
 const {elements:e,media,listeners}=mount();e.navToggle.click();media.matches=true;listeners.media();
 assert.ok(!e.workspace.classList.contains('nav-collapsed'));assert.equal(e.navToggle.attributes['aria-expanded'],'false');
 e.navToggle.click();assert.ok(e.workspace.classList.contains('nav-open'));e.navClose.click();assert.ok(!e.workspace.classList.contains('nav-open'));
 media.matches=false;listeners.media();assert.ok(e.workspace.classList.contains('nav-collapsed'));e.navToggle.click();assert.equal(e.navToggle.attributes['aria-expanded'],'true');
});
test('API manager opens from either mode and preserves the editable draft',async()=>{
 let opened=0;const {elements:e,saved}=mount(undefined,[],{legacyButtons:[{textContent:'模型管理',click(){opened++;}}]});
 await e.configModels.click();e.openApiSettings.click();assert.equal(opened,1);assert.equal(e.connectionDialog.open,false);assert.equal(e.workspace.hidden,true);assert.equal(e.goal.value,'穿模没解决');
 e.launch.click();assert.equal(e.workspace.hidden,false);assert.equal(saved().profiles[0].goal,'穿模没解决');
});
test('login only launches on explicit click and never claims authentication from launch success',async()=>{
 let calls=0;const {elements:e}=mount(undefined,[],{login:async()=>{calls++;return {message:'已启动官方登录窗口；完成后请检查登录。'};}});
 await e.configModels.click();assert.equal(calls,0);await e.startCodexLogin.click();assert.equal(calls,1);assert.match(e.codexLoginState.textContent,/已启动/);assert.doesNotMatch(e.codexLoginState.textContent,/已登录/);
});
test('manual sync reads fresh local context without editing the user draft or generating',async()=>{
 const {elements:e,timers}=mount({id:'a',sourceThreadId:'chat-a',name:'项目',goal:'我的草稿',conversation:'旧记录'});await new Promise(setImmediate);
 await e.syncCurrent.click();assert.match(e.conversation.value,/最新记录/);assert.equal(e.goal.value,'我的草稿');assert.equal(timers.length,0);assert.equal(e.syncCurrent.disabled,false);assert.match(e.status.textContent,/已同步/);
});
test('reference selector searches other projects, saves choices and keeps the main draft intact',async()=>{
 const id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',chats=[{id,title:'制作进度',projectName:'另一个项目'}];
 const {elements:e,saved,timers}=mount(undefined,chats);await new Promise(setImmediate);e.referencesButton.click();e.referenceList.children[0].click();e.referenceUrls.value='https://docs.blender.org/manual/en/latest/';e.referencesApply.click();
 assert.equal(e.referencesDialog.open,false);assert.deepEqual(saved().profiles[0].referenceThreadIds,[id]);assert.equal(e.goal.value,'穿模没解决');assert.equal(timers.length,0);assert.match(saved().profiles[0].webSources,/docs.blender/);
});
test('generation refreshes selected references and passes source-separated text into research and the final model',async()=>{
 const id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';let reviewed,generated;
 const {elements:e,timers}=mount({id:'a',name:'项目',goal:'穿模没解决',conversation:'主记录',referenceThreadIds:[id]},[],{
  prepare:async(_web,_llm,_model,p)=>{reviewed=p;return {verified:true,assessment:{status:'uncertain'},sources:[],queries:[]};},
  generate:async req=>{generated=JSON.parse(req.messages[1].content);return {text:'，请结合参考对话复验。'};}
 });
 await new Promise(setImmediate);e.modelSelect.value='codex:test';e.suggestButton.click();timers.at(-1)();await new Promise(setImmediate);await new Promise(setImmediate);
 assert.equal(reviewed.referenceConversations[0].threadId,id);assert.match(generated.referenceConversations[0].text,/最新记录/);assert.equal(generated.conversation,'主记录');
});
test('stopping a full generation restores the previous prompt, unlocks the editor and ignores the late reply',async()=>{
 let release;const late=new Promise(r=>{release=r;});const hooks={prepare:async()=>({verified:true,assessment:{status:'uncertain'},sources:[],queries:[]}),generate:async()=>late};
 const {elements:e}=mount({id:'a',name:'项目',goal:'穿模没解决',conversation:'记录',generatedPrompt:'上一版完整提示词',generatedGoal:'穿模没解决'},[],hooks);
 await new Promise(setImmediate);e.modelSelect.value='codex:test';const running=e.generate.click();await new Promise(setImmediate);
 assert.equal(e.runBanner.dataset.state,'running');assert.equal(e.runCancel.hidden,false);assert.equal(e.runCancel.disabled,false);assert.equal(e.suggestButton.disabled,true);
 e.runCancel.click();assert.equal(e.runBanner.dataset.state,'cancelled');assert.equal(e.result.value,'上一版完整提示词');assert.equal(e.generate.disabled,false);assert.equal(e.backToDraft.disabled,false);assert.ok(hooks.cancelled>=1);
 release({text:'迟到的结果'});await running;assert.equal(e.result.value,'上一版完整提示词');assert.equal(e.runBanner.dataset.state,'cancelled');
});
test('a streamed suggestion is shown as a preview and only becomes acceptable once complete',async()=>{
 let gate;const open=new Promise(r=>{gate=r;});
 const electronAPI={model:{getEnabledModels:async()=>[{id:'api-m',name:'API'}]},llm:{sendMessageStream:async(_m,_k,cb)=>{cb.onContent('，请连续');await open;cb.onContent('复验。');cb.onFinish({usage:{prompt_tokens:10,completion_tokens:4}});}}};
 const {elements:e,timers}=mount({id:'a',name:'项目',goal:'穿模没解决',conversation:'记录'},[],{engine:'api',electronAPI,prepare:async()=>({verified:true,assessment:{status:'uncertain'},sources:[],queries:[]})});
 await new Promise(setImmediate);assert.equal(e.modeApi.attributes['aria-pressed'],'true');e.modelSelect.value='api-m';e.suggestButton.click();timers.at(-1)();
 for(let i=0;i<4;i++)await new Promise(setImmediate);
 assert.equal(e.suggestionBox.hidden,false);assert.equal(e.suggestionBox.dataset.state,'pending');assert.equal(e.acceptSuggestion.disabled,true);
 e.acceptSuggestion.click();assert.equal(e.goal.value,'穿模没解决');
 gate();for(let i=0;i<4;i++)await new Promise(setImmediate);
 assert.equal(e.suggestionBox.dataset.state,'ready');assert.equal(e.acceptSuggestion.disabled,false);assert.equal(e.runBanner.dataset.state,'success');
 e.acceptSuggestion.click();assert.equal(e.goal.value,'穿模没解决，请连续复验。');
});
test('Codex requests use the chosen reasoning effort, falling back to the model default when unsupported',async()=>{
 const seen=[];const models=[{id:'fast',name:'Fast',efforts:['low','medium'],defaultEffort:'low'},{id:'deep',name:'Deep',efforts:['low','medium','high'],defaultEffort:'medium'}];
 const {elements:e,timers,saved}=mount({id:'a',name:'项目',goal:'穿模没解决',conversation:'记录'},[],{models,state:{codexEffort:'high'},prepare:async()=>({verified:true,assessment:{status:'uncertain'},sources:[],queries:[]}),generate:async req=>{seen.push(req.effort);return {text:'，请复验。'};}});
 await new Promise(setImmediate);
 e.modelSelect.value='codex:deep';e.modelSelect.onchange();assert.equal(e.effortSelect.value,'high');assert.equal(e.effortSelect.hidden,false);
 e.suggestButton.click();timers.at(-1)();for(let i=0;i<4;i++)await new Promise(setImmediate);assert.equal(seen.at(-1),'high');
 e.modelSelect.value='codex:fast';e.modelSelect.onchange();assert.equal(e.effortSelect.value,'low');
 e.suggestButton.click();timers.at(-1)();for(let i=0;i<4;i++)await new Promise(setImmediate);assert.equal(seen.at(-1),'low');
 e.effortSelect.value='medium';e.effortSelect.onchange();assert.equal(saved().codexEffort,'medium');
});
test('appearance setting overrides the system theme and is remembered',()=>{
 const {elements:e,host,saved}=mount();assert.equal(host.dataset.theme,'system');assert.equal(e.themeMode.value,'system');
 e.themeMode.value='dark';e.themeMode.onchange();assert.equal(host.dataset.theme,'dark');assert.equal(saved().theme,'dark');
 const again=mount(undefined,[],{state:{theme:'light'}});assert.equal(again.host.dataset.theme,'light');assert.equal(again.elements.themeMode.value,'light');
});
