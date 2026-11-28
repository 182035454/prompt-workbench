// English interface: every visible string has a translation, model prompts switch language, and the
// panel renders in English without leaving Chinese behind.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const I18n=require('./i18n.js');
const CJK=/[一-鿿]/;
const KEEP=new Set(['界面语言 / Language','中文']);   // 语言选择器保留双语，方便不懂当前语言的人切回去
const decode=s=>s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#10;/g,'\n').replace(/&#39;/g,"'");
function uiKeys(){
 // 面板里每一个中文字面量都要能翻译（不论写在 T('…') 里，还是 T(x||'…')、进度提示或字典值里）；
 // 只有中文版默认按钮和“切换为中文”这一句本来就该保持中文。
 const panel=fs.readFileSync('project-panel.js','utf8').split('\n').filter(l=>!/^\s*\/\//.test(l)).join('\n'),keys=[];
 const zhIntents=panel.match(/:\[\['没解决'[\s\S]*?\]\]/)[0];
 for(const m of panel.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)){const s=m[1].replace(/\\'/g,"'").replace(/\\n/g,'\n');if(CJK.test(s)&&!zhIntents.includes("'"+s+"'")&&s!=='正在切换为中文…')keys.push(s);}
 const body=fs.readFileSync('workspace-studio.html','utf8').replace(/<style>[\s\S]*?<\/style>/g,'');
 for(const m of body.matchAll(/>([^<>]+)</g))keys.push(decode(m[1]).trim());
 for(const m of body.matchAll(/(?:placeholder|title|aria-label)="([^"]+)"/g))keys.push(decode(m[1]).trim());
 return [...new Set(keys.filter(k=>CJK.test(k)))];
}
function backendMessages(){
 const out=[];
 for(const f of ['codex-cli.cjs','codex-bridge.cjs','research-assistant.js','codex-personalizer.js','context-bundle.js','issue-review.js','project-context.cjs']){
  const src=fs.readFileSync(f,'utf8');
  for(const m of src.matchAll(/(?:Error|reject)\(\s*(?:new Error\()?'([^']*[一-鿿][^']*)'/g))out.push(m[1]);
  for(const m of src.matchAll(/(?:message|failure|limited)\s*[:=]\s*[^'\n;]{0,40}?'([^']*[一-鿿][^']*)'/g))out.push(m[1]);
  for(const m of src.matchAll(/onStatus\('([^']*[一-鿿][^']*)'\)/g))out.push(m[1]);
 }
 for(const f of ['codex-reader.py','research_reader.py']){
  const src=fs.readFileSync(f,'utf8');
  for(const m of src.matchAll(/(?:ValueError\(|MISSING_RECORD=|'error':|'discovery':|'limitation':)\s*'([^']*[一-鿿][^']*)'/g))out.push(m[1]);
 }
 return [...new Set(out)];
}
test('every interface string and backend message has an English translation',()=>{
 I18n.setLang('en');
 const keys=uiKeys();assert.ok(keys.length>350,'extraction found '+keys.length);
 assert.deepEqual(keys.filter(k=>!KEEP.has(k)&&I18n.translate(k)===k),[]);
 const messages=backendMessages();assert.ok(messages.length>60,'extraction found '+messages.length);
 assert.deepEqual(messages.filter(k=>I18n.translate(k)===k),[]);
});
test('English entries contain no Chinese and keep every placeholder',()=>{
 for(const [zh,en] of Object.entries(I18n.dictionary)){
  if(!KEEP.has(zh))assert.doesNotMatch(en,CJK,zh);
  const vars=s=>[...s.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort().join();
  assert.equal(vars(en),vars(zh),zh);
 }
});
test('dynamic messages, Electron error wrappers and the Chinese mode',()=>{
 I18n.setLang('en');
 assert.equal(I18n.t('同步失败：{error}',{error:I18n.t(I18n.clean("Error invoking remote method 'project-context-codex': Error: 找不到指定对话"))}),'Sync failed: Chat not found');
 assert.equal(I18n.translate('已读取 3 页资料，正在结合多个来源生成…'),'Read 3 pages; combining the sources…');
 assert.equal(I18n.translate('未读到相关资料（没有读取到与本轮问题相关的网页正文），将仅依据对话记录与核对结论起草…'),'No relevant sources were read (No web page text relevant to this problem was read); drafting from the chat record and the review only…');
 assert.equal(I18n.translate('沿用起草时的核对结论与 2 页资料'),'Reusing the review and 2 pages from drafting');
 assert.equal(I18n.translate('  同步  '),'  Sync  ');
 assert.equal(I18n.translate('a chat title nobody translated'),'a chat title nobody translated');
 I18n.setLang('zh');assert.equal(I18n.t('同步于 {time}',{time:'10:00'}),'同步于 10:00');assert.equal(I18n.translate('同步'),'同步');
});

const {buildMessages,formatUsage,suggest}=require('./codex-personalizer.js');
const base={goal:'The camera still clips',conversation:'User: fix the camera',focusOutput:'Codex: done',stylePrefs:'',outputLang:'en'};
test('English prompts carry English instructions for every add-on, Chinese stays Chinese',()=>{
 const full={...base,preference:'',stylePrefs:'short',referenceConversations:[{threadId:'x',title:'t',messages:[]}],assessment:{status:'uncertain',summary:'s'},research:{verified:true,sources:[{title:'Doc',url:'https://docs.blender.org/x',excerpt:'e'}]}};
 for(const options of [{},{suggestion:true}]){
  const system=buildMessages(full,options)[0].content;
  assert.doesNotMatch(system,CJK);assert.match(system,/English/);
  for(const word of ['research holds','assessment is','referenceConversations are','preference is'])assert.ok(system.includes(word),word);
  assert.match(buildMessages({...full,outputLang:'zh'},options)[0].content,/research 是软件实际读取/);
 }
 assert.equal(formatUsage({input:1200,output:30,total:1230,cached:null,reasoning:null},'en'),'Tokens this run · input 1,200 · output 30 · total 1,230 (as reported by the API; sub-items are not counted twice)');
 assert.match(formatUsage(null,'en'),/^Tokens: the API returned no usage/);
 assert.match(formatUsage(null),/^Token：接口未返回用量/);
});
test('English suggestions keep the space between the typed prefix and the continuation',async()=>{
 const api=reply=>({sendMessageStream:async(m,k,cb)=>{cb.onContent(reply);cb.onFinish({});}});
 assert.equal(await suggest(api(' still clips when the character turns.'),'m',{...base,goal:'The camera'}),'The camera still clips when the character turns.');
 assert.equal(await suggest(api('Please check the near clip plane.'),'m',{...base,goal:'Not fixed.'}),'Not fixed. Please check the near clip plane.');
 assert.equal(await suggest(api('ra still clips.'),'m',{...base,goal:'The came'}),'The camera still clips.');
 assert.equal(await suggest(api('请连续复验。'),'m',{...base,outputLang:'zh',goal:'穿模没解决，'}),'穿模没解决，请连续复验。');
});
test('research planning, the review fallback, the CLI wrapper and the original optimizer follow the language',async()=>{
 const {prepare,clearCache,scopeFor}=require('./research-assistant.js');clearCache();
 let system='';const llm={sendMessageStream:async(m,k,cb)=>{system=m[0].content;cb.onContent('not json');cb.onFinish({});}};
 const evidence=await prepare({research:async()=>({sources:[]})},llm,'m',{...base,recentMessages:[{id:'1',role:'user',text:'The camera still clips'}]});
 assert.doesNotMatch(system,CJK);assert.match(system,/Return JSON only/);
 assert.doesNotMatch(evidence.assessment.summary,CJK);assert.doesNotMatch(evidence.assessment.limitation,CJK);
 // 计划解析失败时，“请重试”连同前面的中文逗号一起去掉，原因才能整句翻译，中文界面也不会出现“计划，）”
 I18n.setLang('en');assert.equal(evidence.limited,'模型未返回有效检索计划');assert.equal(I18n.translate(evidence.limited),'The model did not return a valid research plan');
 assert.notEqual(scopeFor({...base},'m'),scopeFor({...base,outputLang:'zh'},'m'));
 const {framePrompt}=require('./codex-cli.cjs');
 assert.match(framePrompt({messages:[{role:'system',content:buildMessages(base)[0].content},{role:'user',content:'{}'}]}),/^Complete the following/);
 assert.match(framePrompt({messages:[{role:'system',content:buildMessages({...base,outputLang:'zh'})[0].content},{role:'user',content:'{}'}]}),/^请完成以下/);
 const {compose}=require('./project-context.cjs');
 assert.match(compose('fix it',{name:'Game',outputLang:'en'}),/^Rewrite the "original instruction/);
 assert.match(compose('改好',{name:'游戏'}),/^请将/);
});

function mount(state,hooks={}){
 const elements={},listeners={};let saved=state;
 function element(id=''){return {id,value:'',textContent:'',hidden:false,disabled:false,checked:false,children:[],dataset:{},style:{},attributes:{},classList:{items:new Set(),toggle(k,f){const on=f===undefined?!this.items.has(k):f;on?this.items.add(k):this.items.delete(k);return on;},remove(k){this.items.delete(k);},contains(k){return this.items.has(k);}},append(...n){this.children.push(...n);},replaceChildren(...n){this.children=n;},setAttribute(k,v){this.attributes[k]=v;},removeAttribute(k){delete this.attributes[k];},addEventListener(k,v){(listeners[id]??={})[k]=v;},get selectedOptions(){return this.children.filter(x=>x.value===this.value).slice(0,1);},focus(){},setSelectionRange(){},scrollIntoView(){},showModal(){this.open=true;},close(){this.open=false;},click(){return this.onclick?.();}};}
 for(const [,id] of fs.readFileSync('workspace-studio.html','utf8').matchAll(/id="([^"]+)"/g))elements[id]=element(id);
 const root={getElementById:id=>elements[id],querySelectorAll:()=>Object.values(elements),addEventListener(){}};
 const document={body:element(),createElement:()=>({...element(),attachShadow:()=>root}),createTextNode:t=>({textContent:t}),getElementById:()=>element(),querySelectorAll:()=>[]};
 const i18n=require('./i18n.js');i18n.setLang('zh');
 const window={WorkbenchI18n:i18n,ContextBundle:require('./context-bundle.js'),RunProgress:require('./run-progress.js'),IssueReview:require('./issue-review.js'),CodexPersonalizer:require('./codex-personalizer.js'),ResearchAssistant:{clearCache(){},prepare:async()=>({})},matchMedia:()=>({matches:false,addEventListener(){}}),projectCodex:{list:async()=>[],read:async()=>({}),cliStatus:async()=>({authenticated:true,models:[{id:'gpt-6.1-sol',name:'test'}],message:'已登录'})},electronAPI:{}};
 const location={reloads:0,reload(){this.reloads++;}};
 vm.runInNewContext(fs.readFileSync('project-panel.js','utf8'),{window,document,location,crypto:require('node:crypto').webcrypto,localStorage:{getItem:()=>JSON.stringify(saved),setItem:(_,v)=>{saved=JSON.parse(v);}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},confirm:()=>true,console,Blob,URL});
 return {e:elements,saved:()=>saved,location,i18n,host:document.body.children[0]};
}
const texts=node=>[node.textContent,node.title,node.attributes?.title,...(node.children||[]).flatMap(texts)].filter(x=>typeof x==='string'&&x);
test('the panel renders English chips and labels, and switching language saves and reloads once',async()=>{
 const en=mount({selected:'',profiles:[],lang:'en',autoSuggest:false});await new Promise(r=>setImmediate(r));
 assert.equal(en.i18n.lang,'en');assert.equal(en.host.lang,'en');
 const chips=texts(en.e.intentRow);assert.ok(chips.includes('Not fixed'),chips.join('|'));assert.deepEqual(chips.filter(s=>CJK.test(s)),[]);
 en.e.settingsButton.onclick();assert.match(en.e.intentConfig.value,/^Not fixed｜This still isn’t fixed: /);
 assert.equal(en.e.langSelect.value,'en');
 en.e.langSelect.value='zh';en.e.langSelect.onchange();assert.equal(en.saved().lang,'zh');assert.equal(en.location.reloads,1);
 const zh=mount({selected:'',profiles:[],autoSuggest:false});await new Promise(r=>setImmediate(r));
 assert.equal(zh.i18n.lang,'zh');assert.equal(zh.saved().lang,'zh');assert.ok(texts(zh.e.intentRow).some(s=>CJK.test(s)));
 zh.e.langSelect.value='zh';zh.e.langSelect.onchange();assert.equal(zh.location.reloads,0);
});
