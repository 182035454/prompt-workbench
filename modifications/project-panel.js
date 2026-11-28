// Local customization, AGPL-3.0-only.
// Codex 提示词工作台：项目导航、草稿起草、完整提示词生成与依据侧栏。界面文字以中文为源，经 i18n.js 显示为英文。
(() => {
  const KEY = 'prompt-optimizer-project-context-v1';
  const DEFAULT_LANG = 'zh';
  const fields = ['name','background','constraints','acceptance','conversation','focusOutput','goal'];
  let state = {enabled:false,selected:'',profiles:[]}, storageError = '';
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const parsed = JSON.parse(raw); if (!Array.isArray(parsed.profiles)) throw Error(); state = parsed; }
  } catch { storageError = '读取档案失败，原数据未改动。'; }
  // 界面语言：保存过就用保存的，否则用这个版本的默认语言；写回一次，原有工具的项目上下文也按这个语言组织提示。
  const I18n = window.WorkbenchI18n || {t:(s,v)=>v?String(s).replace(/\{(\w+)\}/g,(_,k)=>v[k]??''):s,lang:'zh',setLang(){},translateTree(){},clean:m=>m};
  if (!['zh','en'].includes(state.lang)) { state = {...state, lang: DEFAULT_LANG}; if (!storageError) { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} } }
  I18n.setLang(state.lang);
  const T = (text, vars) => I18n.t(text, vars);
  const E = error => T(I18n.clean(error?.message ?? String(error)));
  const en = I18n.lang === 'en';
  const host = document.createElement('div'); document.body.append(host);
  const root = host.attachShadow({mode:'open'});
  const applyTheme = () => { host.dataset.theme = ['light','dark'].includes(state.theme) ? state.theme : 'system'; };
  root.innerHTML = /*WORKSPACE_LAYOUT*/'';
  I18n.translateTree(root); host.lang = en ? 'en' : 'zh-CN';
  const $ = id => root.getElementById(id), workspace = $('workspace');
  const usageText = usage => window.CodexPersonalizer.formatUsage(usage, I18n.lang);
  const clock = value => value ? new Date(value).toLocaleTimeString(en ? 'en-US' : 'zh-CN',{hour:'2-digit',minute:'2-digit'}) : '';

  // ---------- 小工具 ----------
  // 状态栏只保留一行；tone 决定左侧圆点颜色（idle / info / busy / success / warn / error）。
  function say(text, tone='info') { const s=$('status'); s.textContent=text||''; s.dataset.tone=text?tone:'idle'; }
  function node(tag, className, text) { const n=document.createElement(tag); if(className)n.className=className; if(text!==undefined)n.textContent=text; return n; }
  // Codex 数据库里的时间可能是秒、毫秒或 ISO 字符串，统一成毫秒。
  function timeOf(v) { if(v===null||v===undefined||v==='')return 0; const n=Number(v); if(Number.isFinite(n)&&n>0)return n<1e12?n*1000:n; const t=Date.parse(v); return Number.isFinite(t)?t:0; }
  function relativeTime(v) {
    const t=timeOf(v); if(!t)return '';
    const diff=Date.now()-t, minute=60000, hour=60*minute, day=24*hour;
    if(diff<minute)return T('刚刚'); if(diff<hour)return T('{n} 分钟前',{n:Math.floor(diff/minute)}); if(diff<day)return T('{n} 小时前',{n:Math.floor(diff/hour)});
    if(diff<2*day)return T('昨天'); if(diff<7*day)return T('{n} 天前',{n:Math.floor(diff/day)});
    const d=new Date(t); return (d.getFullYear()===new Date().getFullYear()?'':d.getFullYear()+'/')+(d.getMonth()+1)+'/'+d.getDate();
  }
  const hueOf = text => [...String(text||'')].reduce((h,ch)=>(h*31+ch.codePointAt(0))>>>0,7)%6;
  const projectLabel = name => T(name||'未分组');

  // ---------- 完整提示词的阅读视图 ----------
  // 只识别段落、编号/项目列表、小标题、`代码`、**加粗** 和网址；全部用 DOM 节点生成，不拼接 HTML。
  function inline(text){
    const out=[],re=/(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(https?:\/\/[^\s<>"'）)】，。；]+)/g;let last=0,m;
    while((m=re.exec(text))){
      if(m.index>last)out.push(document.createTextNode(text.slice(last,m.index)));
      if(m[1])out.push(node('code','',m[1].slice(1,-1)));
      else if(m[2])out.push(node('strong','',m[2].slice(2,-2)));
      else{const url=m[3],a=node('a','',url);a.href=url;a.onclick=e=>{e.preventDefault();window.electronAPI?.shell?.openExternal?.(url)?.catch?.(()=>say(T('打开链接失败，请复制地址。'),'error'));};out.push(a);}
      last=re.lastIndex;
    }
    if(last<text.length)out.push(document.createTextNode(text.slice(last)));
    return out;
  }
  // “保留：”“验收：”这类短标签加粗，便于扫读；网址里的冒号不算。
  function inlineWithLabel(text){const m=text.match(/^([^\s：:，。、`*]{1,8}|[A-Za-z][A-Za-z ]{0,18})([：:])(\s.*|[^/].*|)$/);return m&&!/^\/\//.test(m[3])?[node('span','label',m[1]+m[2]),...inline(m[3])]:inline(text);}
  function renderDoc(box,text){
    const blocks=[];let para=[],list=null,lastItem=null;
    const flushPara=()=>{if(!para.length)return;const p=node('p');para.forEach((l,i)=>{if(i)p.append(node('br'));p.append(...inlineWithLabel(l));});blocks.push(p);para=[];};
    const flushList=()=>{if(list)blocks.push(list.el);list=null;lastItem=null;};
    for(const raw of String(text||'').replace(/\r\n?/g,'\n').split('\n')){
      const line=raw.replace(/\s+$/,'');
      if(!line.trim()){flushPara();flushList();continue;}
      const ol=line.match(/^\s*(\d{1,3})(?:[.)]\s+|[、）]\s*)(.+)$/),ul=line.match(/^\s*[-*•·]\s+(.+)$/),h=line.match(/^\s*#{1,4}\s+(.+)$/);
      if(ol||ul){
        flushPara();const type=ol?'ol':'ul';
        if(!list||list.type!==type){flushList();list={type,el:node(type)};if(ol&&ol[1]!=='1')list.el.setAttribute('start',ol[1]);}
        lastItem=node('li');lastItem.append(...inlineWithLabel(ol?ol[2]:ul[1]));list.el.append(lastItem);continue;
      }
      if(h){flushPara();flushList();const el=node('h4');el.append(...inline(h[1]));blocks.push(el);continue;}
      if(lastItem&&/^\s{2,}\S/.test(raw)){lastItem.append(node('br'),...inline(line.trim()));continue;}
      flushList();para.push(line.trim());
    }
    flushPara();flushList();
    if(!blocks.length)blocks.push(node('p','placeholder',T('在“编辑草稿”里确认要求，再点击“生成完整提示词”。')));
    box.replaceChildren(...blocks);
  }

  // ---------- 本轮运行横幅 ----------
  const runPhases=['sync','review','research','generate'], stepIds=['stepSync','stepReview','stepResearch','stepGenerate'];
  const phaseNames={queued:'准备请求',sync:'读取最新对话',review:'核对你的疑问',research:'查阅相关资料',generate:'生成内容'};
  const runTitles={success:'本轮已完成',error:'本轮未完成',cancelled:'本轮已停止'};
  const duration=s=>s<60?T('{s} 秒',{s}):T('{m} 分 {s} 秒',{m:Math.floor(s/60),s:s%60});
  const progress=window.RunProgress.create({every:fn=>setInterval(fn,1000),stop:id=>clearInterval(id),text:{preparing:T('正在准备本次请求…'),superseded:T('输入或选择已变化，旧请求结果不会应用。')},render:view=>{
    const running=view?.state==='running';
    $('runBanner').hidden=!view;$('editorPanel').setAttribute('aria-busy',String(running));
    $('suggestButton').disabled=running||busy;$('suggestLabel').textContent=running?T('处理中…'):T('核对并起草');$('runCancel').hidden=!running;
    if(!view)return;
    $('runBanner').dataset.state=view.state;
    $('runIcon').textContent=running?'':view.state==='success'?'✓':view.state==='error'?'!':'—';
    const title=running?T('正在{phase}…',{phase:T(phaseNames[view.phase])}):T(runTitles[view.state]);
    if($('runTitle').textContent!==title)$('runTitle').textContent=title;
    const detail=T(view.detail);
    if($('runDetail').textContent!==detail)$('runDetail').textContent=detail;
    $('runElapsed').textContent=(running?T('已等待 {t}',{t:duration(view.elapsed)}):T('用时 {t}',{t:duration(view.elapsed)}));
    stepIds.forEach((id,i)=>{$(id).dataset.state=i<runPhases.indexOf(view.phase)?'done':runPhases[i]===view.phase?'active':'pending';});
    $('runWait').hidden=!running||view.quietElapsed<45;
    $('runWait').textContent=T('本步骤仍在等待返回。转圈和计时表示请求未结束，不代表服务端已有新进展。');
  }});

  const legacyApp = document.getElementById('app');
  const workspaceVisible = () => !workspace.hidden;
  function showTools(){
    setEngineOpen(false);$('settingsDialog').close();$('connectionDialog').close();$('referencesDialog').close();workspace.hidden=true;$('launch').hidden=false;
    if(legacyApp){legacyApp.inert=false;legacyApp.removeAttribute('aria-hidden');}
  }
  let chats=[], loaded=false, dirty=false, busy=false, draft={}, loadVersion=0, suggestion=null, suggestionTimer=null, composing=false, fullRun=null, suggestionRunId=null;
  let hasUpdate=false, resultMode='read';
  const expanded = new Set(), closed = new Set();
  const profile = () => state.profiles.find(p => p.id === state.selected);
  const values = () => Object.fromEntries(fields.map(k => [k,$(k).value]));
  // 写法偏好对所有对话生效，只在发请求时带上，不写进单个档案；输出语言跟随界面语言。
  const withPrefs = p => ({...p, stylePrefs: typeof state.stylePrefs==='string' ? state.stylePrefs : '', outputLang: I18n.lang});

  // ---------- 快捷起草按钮（可在设置里自定义） ----------
  // 点一下把对应的开头放进输入框，再按这个方向核对并起草；再点一次取消。
  const DEFAULT_INTENTS=(en?[['Not fixed','This still isn’t fixed: '],['Next step','OK, go on to the next step: '],['Verify first','Don’t change anything yet, verify first: '],['Explain why','First explain why: '],['Wrap up','Let’s wrap up this round and summarize: ']]
    :[['没解决','这个问题还没有解决：'],['继续下一步','可以，继续下一步：'],['先复验','先不要改，先复验一下：'],['解释原因','先解释清楚原因：'],['收尾总结','这一轮先收尾，总结一下：']]).map(([label,text])=>({label,text}));
  let intents=[];
  function loadIntents(){const saved=Array.isArray(state.intents)?state.intents.filter(x=>x&&typeof x.label==='string'&&typeof x.text==='string'&&x.label.trim()&&x.text.trim()):[];intents=(saved.length?saved:DEFAULT_INTENTS).slice(0,8);}
  const intentText=()=>intents.map(it=>it.label+'｜'+it.text).join('\n');
  function parseIntents(text){
    const list=[];
    for(const line of String(text).split(/\r?\n/)){
      const t=line.trim();if(!t)continue;
      const m=t.match(/^([^｜|]{1,16})[｜|](.{1,80})$/);
      if(!m||!m[1].trim()||!m[2].trim())return {error:T('这一行格式不对：“{line}”。请写成“按钮名｜开头”，按钮名最多 16 个字，开头最多 80 个字。',{line:t.slice(0,20)})};
      list.push({label:m[1].trim(),text:m[2].replace(/^\s+/,'')});
    }
    if(!list.length)return {error:T('至少保留一个按钮。')};
    if(list.length>8)return {error:T('最多 8 个按钮，请删掉 {n} 个。',{n:list.length-8})};
    return {list};
  }
  function renderIntentChips(){
    $('intentRow').replaceChildren(...intents.map((it,i)=>{const b=node('button','chip',it.label);b.dataset.intent=String(i);b.title=it.text;b.setAttribute('aria-pressed','false');b.onclick=()=>applyIntent(it.text);return b;}));
    renderIntents();
  }
  function renderIntents(){const goal=$('goal').value;for(const b of $('intentRow').children||[]){const it=intents[Number(b.dataset?.intent)];if(it)b.setAttribute('aria-pressed',String(goal.startsWith(it.text)));}}
  function applyIntent(starter){
    const goal=$('goal').value,active=goal.startsWith(starter);let rest=goal;
    for(const it of intents)if(rest.startsWith(it.text)){rest=rest.slice(it.text.length);break;}
    rest=rest.replace(/^\s+/,'');$('goal').value=active?rest:starter+rest;
    invalidateSuggestion();dirty=true;delete draft.suggestion;updatePreview();renderAssessment(null);
    $('goal').focus();$('goal').setSelectionRange($('goal').value.length,$('goal').value.length);
    if(active){saveDraft();say(T('已取消起草方向。'));return;}
    queueSuggestion(0,true);
  }

  // ---------- 资料与顶栏 ----------
  function updatePreview() {
    const data=values(),goal=$('goal').value.length;
    $('count').textContent=T('{n} / 76000 字符',{n:Object.values(data).join('').length});
    $('preview').textContent=JSON.stringify(data,null,2);
    $('goalCount').textContent=goal?T('{n} 字',{n:goal}):'';renderIntents();
  }
  function updateCard() {
    $('selectedTitle').textContent=draft.sourceTitle || ($('name').value ? T('{name} · 已保存的资料',{name:$('name').value}) : T('从左侧选择一个对话'));
    const meta=[],hasContext=!!($('conversation').value.trim()||$('focusOutput').value.trim());
    if(draft.sourceThreadId){
      meta.push(node('span','meta-chip project',draft.projectName?projectLabel(draft.projectName):($('name').value||T('未分组'))));
      if(hasUpdate){const alert=node('button','meta-chip alert',T('有新进度 · 点此同步'));alert.title=T('Codex 里这段对话的记录有更新');alert.onclick=()=>$('syncCurrent').click();meta.push(alert);}
      meta.push(draft.sourceActivity==='running'?node('span','meta-chip live',T('记录显示正在进行')):node('span','meta-chip linked',T('已连接对话')));
      if(draft.snapshotAt)meta.push(node('span','meta-chip time',T('同步于 {time}',{time:clock(draft.snapshotAt)})));
    }else meta.push(node('span','meta-chip hint',hasContext?T('使用档案中粘贴的对话资料'):T('选择对话后，告诉我你发现了什么。')));
    $('selectedMeta').replaceChildren(...meta);
    $('welcome').hidden=!!(draft.sourceThreadId||hasContext);
    renderPin();
  }
  function fill(p) {
    invalidateSuggestion();progress.reset();hasUpdate=false;
    draft=p?{...p}:{id:crypto.randomUUID()};
    for(const k of fields) $(k).value=p?.[k] || '';
    $('enabled').checked=p?state.enabled:true; updatePreview(); updateCard(); say(storageError?T(storageError):'','error');
    replyOptions();renderReferenceSummary();$('autoSuggest').checked=state.autoSuggest!==false;
    $('suggestionUsage').textContent=p?.suggestionUsage!==undefined?usageText(p.suggestionUsage):'';
    resultMode='read';setResult(p?.generatedPrompt&&p.generatedPrompt!==p.acceptedSuggestion?p.generatedPrompt:'');
    $('resultBox').hidden=false;
    $('tokenUsage').textContent=$('result').value?usageText(p?.tokenUsage):T('生成后显示本次 Token 用量');
    renderResearch(p?.research);renderAssessment(p?.assessment||p?.research?.assessment);setOutputTab(p?.generatedPrompt?'full':'draft');
    if(p?.suggestion?.researched&&p.suggestion.prefix===p.goal){
      suggestion={text:p.suggestion.text,prefix:p.goal,revision:session.revision};showSuggestion(suggestion.text,suggestion.prefix);setOutputTab('draft');
      say(T('已恢复上次草稿与核对结果；重新起草会先同步最新记录。'));
    }
  }
  function replyOptions(){
    const option=(value,text)=>{const o=node('option','',text);o.value=value;return o;};
    $('replySelect').replaceChildren(option('latest',T('跟随最新输出（包括进行中的进度）')),option('',T('手动指定／保留当前输出')));
    (draft.recentReplies||[]).forEach((r,i)=>$('replySelect').append(option(String(i),(r.channel==='final'?T('最终回复'):T('进度回复'))+' · '+(r.timestamp||'')+' · '+r.text.replace(/\s+/g,' ').slice(0,58)+(r.truncated?T(' [已截取]'):''))));
    const index=(draft.recentReplies||[]).findIndex(r=>r.text===$('focusOutput').value);$('replySelect').value=draft.focusMode==='pinned'?(index>=0?String(index):''):'latest';
  }
  $('replySelect').onchange=()=>{
    const v=$('replySelect').value;draft.focusMode=v==='latest'?'latest':'pinned';
    if(v==='latest')$('focusOutput').value=draft.recentReplies?.at(-1)?.text||'';
    else if(v!=='')$('focusOutput').value=draft.recentReplies[Number(v)].text;
    invalidateSuggestion();dirty=true;updatePreview();queueSuggestion();
  };

  // ---------- 生成设置：方式、模型、推理强度与登录 ----------
  let mode=state.engine==='api'?'api':'codex';
  const engine=()=>mode;
  function llmFor(model){
    if((engine()==='codex')!==model.startsWith('codex:'))throw Error('生成方式已变化，请等待模型列表刷新后重试。');
    if(!model.startsWith('codex:'))return window.electronAPI.llm;
    return {sendMessageStream:async(messages,key,callbacks)=>{const r=await window.projectCodex.cliGenerate({model:key.slice(6),messages,effort:effortFor(key)});callbacks.onContent(r.text);callbacks.onFinish({usage:r.usage});}};
  }
  // 推理强度：记住你的选择；当前模型不支持时退回模型默认值。低更快、更省额度，高更细致。
  const EFFORTS=['low','medium','high'],effortNames={low:'低',medium:'中',high:'高'};let codexModels=new Map();
  function effortFor(model){
    const info=codexModels.get(model),wanted=EFFORTS.includes(state.codexEffort)?state.codexEffort:'medium',allowed=info?.efforts?.length?info.efforts:EFFORTS;
    if(allowed.includes(wanted))return wanted;
    return allowed.includes(info?.defaultEffort)?info.defaultEffort:allowed.includes('medium')?'medium':allowed[0];
  }
  function renderEffort(){
    const codex=engine()==='codex';$('effortSection').hidden=!codex;
    if(codex){
      const info=codexModels.get($('modelSelect').value);
      for(const o of $('effortSelect').options||[])o.disabled=!!info?.efforts?.length&&!info.efforts.includes(o.value);
      $('effortSelect').value=effortFor($('modelSelect').value);
    }
    updateEngineSummary();
  }
  // 顶栏只显示一个“生成设置”按钮：方式 · 模型 · 推理强度；圆点颜色表示登录或 API 是否可用。
  function updateEngineSummary(){
    const option=$('modelSelect').selectedOptions[0],ready=!!option?.value,codex=engine()==='codex';
    const parts=[codex?'Codex':'API',ready?option.textContent.split(' · ')[0]:(codex?T('未登录'):T('未配置'))];
    if(codex&&ready)parts.push(T('推理{level}',{level:T(effortNames[effortFor(option.value)])}));
    $('engineSummary').textContent=parts.join(' · ');
  }
  function setEngineOpen(open){$('enginePopover').hidden=!open;$('enginePill').setAttribute('aria-expanded',String(open));}
  $('enginePill').onclick=()=>setEngineOpen($('enginePopover').hidden);
  root.addEventListener('click',e=>{if($('enginePopover').hidden)return;const path=e.composedPath?.()||[];if(path.length&&!path.includes($('enginePopover'))&&!path.includes($('enginePill')))setEngineOpen(false);});
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('enginePopover').hidden){setEngineOpen(false);$('enginePill').focus();}});
  function setConnection(kind,text){$('enginePill').dataset.state=kind;$('connectionLabel').textContent=text;}
  function setEngineInfo(text,kind){$('engineInfo').textContent=text;$('engineInfo').dataset.state=kind;}
  function setLoginState(text,kind){$('codexLoginState').textContent=text;$('codexLoginState').dataset.state=kind;}
  let modelLoadVersion=0;
  async function loadModels(){
    const version=++modelLoadVersion,current=engine();$('modelSelect').replaceChildren();
    $('reloadModels').disabled=true;const previous=current==='codex'?state.lastCodexModel:state.lastModelId;setConnection('checking',T('检查连接…'));
    try{
      let models;
      if(current==='codex'){
        const info=await window.projectCodex.cliStatus();models=info.authenticated?info.models.map(m=>({id:'codex:'+m.id,name:m.name})):[];
        if(version!==modelLoadVersion)return;codexModels=new Map((info.authenticated?info.models:[]).map(m=>['codex:'+m.id,m]));
        setEngineInfo(T(info.message),info.authenticated?'ok':'warn');setConnection(info.authenticated?'ok':'warn',info.authenticated?T('Codex 已登录'):T('Codex 未登录'));
      }else{
        models=await window.electronAPI.model.getEnabledModels();if(version!==modelLoadVersion)return;
        setEngineInfo(T('使用软件配置的 API · 按接口计费'),models.length?'ok':'warn');setConnection(models.length?'ok':'warn',models.length?T('API 已就绪'):T('API 未配置'));
      }
      $('modelSelect').replaceChildren();
      for(const m of models){const o=node('option','',m.name+(m.modelId?' · '+m.modelId:''));o.value=m.id;$('modelSelect').append(o);}
      if(!models.length){const o=node('option','',current==='codex'?T('登录后可选模型'):T('尚未启用 API 模型'));o.value='';$('modelSelect').append(o);}
      if(models.some(m=>m.id===previous))$('modelSelect').value=previous;
      $('modelHint').textContent=current==='codex'?T('复用官方 Codex CLI 的 ChatGPT 登录，额度由订阅与账号状态决定；不会自动切换为 API。'):T('使用已启用的 API 模型。');
      if(!models.length)say(current==='codex'?T('Codex 还没登录：点右上角的生成设置，再点“登录与 API…”完成登录。'):T('请先在 API 设置中启用模型。'),'warn');
    }catch(e){if(version===modelLoadVersion){setEngineInfo(E(e),'error');setConnection('error',T('连接异常'));}}
    finally{if(version===modelLoadVersion){$('reloadModels').disabled=false;updateModelLabel();renderEffort();}}
  }
  function updateModelLabel(){$('selectedModelLabel').textContent=$('modelSelect').selectedOptions[0]?.textContent||T('请选择模型');}
  function renderMode(){$('modeCodex').setAttribute('aria-pressed',String(mode==='codex'));$('modeApi').setAttribute('aria-pressed',String(mode==='api'));}
  async function setMode(next){if(next===mode||busy)return;mode=next;renderMode();renderEffort();invalidateSuggestion();await session.settled();persist({...state,engine:mode});await loadModels();}
  renderMode();applyTheme();setEngineOpen(false);$('themeMode').value=host.dataset.theme;$('langSelect').value=I18n.lang;
  $('themeMode').onchange=()=>{if(persist({...state,theme:$('themeMode').value}))applyTheme();};
  // 切换界面语言后重新加载一次界面，草稿与档案都保存在本地，不会丢。
  $('langSelect').onchange=()=>{
    const next=$('langSelect').value==='en'?'en':'zh';if(next===I18n.lang)return;
    if(busy||session.active){$('langSelect').value=I18n.lang;say(T('请等本轮结束后再切换语言。'),'warn');return;}
    if(dirty&&!saveDraft()){$('langSelect').value=I18n.lang;return;}
    if(persist({...state,lang:next})){say(next==='en'?'Switching to English…':'正在切换为中文…');if(typeof location!=='undefined'&&location.reload)location.reload();}
  };
  $('modeCodex').onclick=()=>setMode('codex');$('modeApi').onclick=()=>setMode('api');
  $('reloadModels').onclick=loadModels;
  async function checkLogin(){
    $('checkCodexLogin').disabled=true;setLoginState(T('正在检查本机 Codex 登录…'),'checking');
    try{const info=await window.projectCodex.cliStatus();setLoginState(T(info.message),info.authenticated?'ok':'warn');}
    catch(e){setLoginState(T('检查失败：{error}',{error:E(e)}),'error');}
    finally{$('checkCodexLogin').disabled=false;}
  }
  $('configModels').onclick=()=>{setEngineOpen(false);$('apiSettingsState').textContent='';$('connectionDialog').showModal();return checkLogin();};
  $('connectionClose').onclick=()=>$('connectionDialog').close();
  $('checkCodexLogin').onclick=async()=>{await checkLogin();await loadModels();};
  $('startCodexLogin').onclick=async()=>{
    $('startCodexLogin').disabled=true;
    try{const result=await window.projectCodex.cliLogin();setLoginState(T(result.message),'info');}
    catch(e){setLoginState(T('打开登录失败：{error}',{error:E(e)}),'error');}
    finally{$('startCodexLogin').disabled=false;}
  };
  $('openApiSettings').onclick=()=>{if(dirty&&!saveDraft())return;const b=[...document.querySelectorAll('button')].find(b=>/模型管理|Model Manager/i.test(b.textContent));if(b){invalidateSuggestion();showTools();b.click();}else $('apiSettingsState').textContent=T('API 设置正在初始化，请稍后再试。');};

  // ---------- 关联对话与网页 ----------
  let referenceDraft=new Set(),referencePinned=new Set();
  function renderReferenceSummary(){
    const count=(draft.referenceThreadIds||[]).length,urls=String(draft.webSources||'').split(/\s+/).filter(Boolean).length;
    $('referencesCount').textContent=String(count+urls);$('referencesCount').hidden=!(count+urls);
    $('referencesButton').title=count||urls?T('已关联 {chats} 个对话、{pages} 个网页',{chats:count,pages:urls}):T('关联其他对话或网页资料');
    $('referenceSummary').textContent=(draft.referenceSummary||[]).map(r=>T('{title} · 读取于 {time}',{title:T(r.title),time:clock(r.readAt)})+(r.truncated?T(' · 部分记录已截取'):'')).join('\n')||(count||urls?T('已选择 {chats} 个参考对话、{pages} 个网页，生成前读取最新内容。',{chats:count,pages:urls}):T('当前只使用主对话；可以关联其他对话，补充背景与制作进度。'));
  }
  function renderReferenceChoices(){
    $('referenceList').replaceChildren();const term=$('referenceSearch').value.trim().toLowerCase().replace('codex://threads/','');
    const mentions=window.ContextBundle.mentioned(chats,$('goal').value+'\n'+$('conversation').value+'\n'+$('focusOutput').value,draft.sourceThreadId);
    const mentionedIds=new Set(mentions.map(c=>c.id));
    const candidates=chats.filter(c=>c.id!==draft.sourceThreadId&&c.hasRecord!==false&&(c.title+' '+c.projectName+' '+c.id).toLowerCase().includes(term));
    candidates.sort((a,b)=>Number(referencePinned.has(b.id))-Number(referencePinned.has(a.id))||Number(mentionedIds.has(b.id))-Number(mentionedIds.has(a.id)));
    for(const c of candidates.slice(0,60)){
      const picked=referenceDraft.has(c.id),b=node('button','reference-choice');b.dataset.threadId=c.id;b.setAttribute('aria-pressed',String(picked));
      const meta=node('span','ref-meta',projectLabel(c.projectName)+(relativeTime(c.updated_at)?' · '+relativeTime(c.updated_at):''));
      if(mentionedIds.has(c.id))meta.append(node('span','mention',T(' · 当前资料提及')));
      const body=node('span','ref-body');body.append(node('span','ref-title',T(c.title)),meta);b.append(node('span','check'),body);
      b.onclick=()=>{if(referenceDraft.has(c.id))referenceDraft.delete(c.id);else if(referenceDraft.size<3)referenceDraft.add(c.id);else{$('referenceMessage').textContent=T('最多关联 3 个其他对话，请先取消一个。');return;}renderReferenceChoices();};
      $('referenceList').append(b);
    }
    $('referenceMessage').textContent=T('已选 {n} / 3 个参考对话',{n:referenceDraft.size})+(candidates.length>60?T('；输入名称继续缩小范围'):'')+(candidates.length?'':T('；没有匹配的本地对话'));
  }
  $('referencesButton').onclick=()=>{referenceDraft=new Set(draft.referenceThreadIds||[]);referencePinned=new Set(referenceDraft);$('referenceSearch').value='';$('referenceUrls').value=draft.webSources||'';renderReferenceChoices();$('referencesDialog').showModal();};
  $('referenceSearch').oninput=renderReferenceChoices;
  $('referencesCancel').onclick=()=>$('referencesDialog').close();
  $('referencesApply').onclick=()=>{
    const urls=$('referenceUrls').value.trim().split(/\s+/).filter(Boolean);
    if(urls.length>4||urls.some(u=>!/^https:\/\//i.test(u)||u.length>2000)){$('referenceMessage').textContent=T('请每行填写一个 HTTPS 网页链接，最多 4 个。');return;}
    invalidateSuggestion();draft.referenceThreadIds=[...referenceDraft];draft.webSources=urls.join('\n');delete draft.referenceSummary;delete draft.research;delete draft.assessment;delete draft.suggestion;dirty=true;renderReferenceSummary();renderResearch(null);renderAssessment(null);
    if(saveDraft()){$('referencesDialog').close();say(T('参考来源已保存。点击“核对并起草”读取并综合这些资料。'),'success');}
  };

  // ---------- 编辑阶段与面板开合 ----------
  function setResult(text){$('result').value=text;renderResultView();}
  function renderResultView(){
    const edit=resultMode==='edit';$('result').hidden=!edit;$('resultView').hidden=edit;
    $('viewRead').setAttribute('aria-pressed',String(!edit));$('viewEdit').setAttribute('aria-pressed',String(edit));
    if(!edit)renderDoc($('resultView'),$('result').value);
  }
  function setResultMode(next){resultMode=next;renderResultView();if(next==='edit')$('result').focus();}
  $('viewRead').onclick=()=>setResultMode('read');$('viewEdit').onclick=()=>setResultMode('edit');
  $('resultView').addEventListener('dblclick',()=>{if(!busy)setResultMode('edit');});
  function setOutputTab(tab){
    const full=tab==='full';$('draftPane').hidden=full;$('fullPane').hidden=!full;
    $('draftTab').setAttribute('aria-selected',String(!full));$('fullTab').setAttribute('aria-selected',String(full));
    $('suggestButton').hidden=full;$('generate').hidden=full;$('backToDraft').hidden=!full;$('copyResult').hidden=!full;
    const linked=full&&!!draft.sourceThreadId&&typeof window.projectCodex.openThread==='function';$('openCodex').hidden=!linked;$('copyResult').classList.toggle('primary',!linked);$('openCodex').disabled=busy||!$('result').value.trim();
    $('actionHint').textContent=full?T('检查后复制回原对话'):T('先接受或修改草稿，再生成完整提示词');
    $('copyResult').disabled=busy||!$('result').value.trim();
    $('resultHint').textContent=draft.generatedGoal&&draft.generatedGoal!==$('goal').value?T('这是上一份草稿的结果。返回修改草稿并重新生成后再复制。'):$('result').value?T('已保存的完整提示词，双击正文或点“编辑”可以修改。'):T('先在“编辑草稿”中确认要求，再生成完整提示词。');
    renderHistory();
  }
  $('draftTab').onclick=()=>setOutputTab('draft');$('fullTab').onclick=()=>setOutputTab('full');
  $('backToDraft').onclick=()=>{setOutputTab('draft');$('goal').focus();};
  $('settingsButton').onclick=()=>{setEngineOpen(false);$('stylePrefs').value=typeof state.stylePrefs==='string'?state.stylePrefs:'';$('intentConfig').value=intentText();$('intentMessage').textContent='';$('autoSync').checked=state.autoSync!==false;$('langSelect').value=I18n.lang;$('settingsDialog').showModal();};
  $('settingsClose').onclick=()=>{if(dirty&&!saveDraft())return;$('settingsDialog').close();};
  function setContextOpen(open){workspace.classList.toggle('context-open',open);$('contextToggle').setAttribute('aria-expanded',String(open));}
  $('contextToggle').onclick=()=>setContextOpen(!workspace.classList.contains('context-open'));
  $('contextClose').onclick=()=>setContextOpen(false);
  const navMedia=window.matchMedia('(max-width:860px)');let desktopNavOpen=true,mobileNavOpen=false;
  function renderNav(){const small=navMedia.matches,open=small?mobileNavOpen:desktopNavOpen;workspace.classList.toggle('nav-open',small&&open);workspace.classList.toggle('nav-collapsed',!small&&!open);$('navToggle').setAttribute('aria-expanded',String(open));$('navToggle').title=open?T('收起项目导航'):T('展开项目导航');}
  $('navToggle').onclick=()=>{if(navMedia.matches)mobileNavOpen=!mobileNavOpen;else desktopNavOpen=!desktopNavOpen;renderNav();};
  $('navClose').onclick=()=>{if(navMedia.matches)mobileNavOpen=false;else desktopNavOpen=false;renderNav();};
  // 窄屏时点击导航外的遮罩即可收起。
  workspace.addEventListener('click',e=>{if(e.target===workspace&&mobileNavOpen){mobileNavOpen=false;renderNav();}});
  navMedia.addEventListener?.('change',()=>{mobileNavOpen=false;renderNav();});renderNav();

  // ---------- 置顶 ----------
  const pinnedIds=()=>new Set(Array.isArray(state.pinned)?state.pinned:[]);
  function renderPin(){
    const id=draft.sourceThreadId,on=!!id&&pinnedIds().has(id);
    $('pinChat').disabled=!id||busy;$('pinChat').setAttribute('aria-pressed',String(on));
    $('pinChat').title=on?T('取消置顶'):T('置顶当前对话');$('pinChat').setAttribute('aria-label',on?T('取消置顶当前对话'):T('置顶当前对话'));
  }
  $('pinChat').onclick=()=>{
    const id=draft.sourceThreadId;if(!id)return;const on=!pinnedIds().has(id);
    const list=(Array.isArray(state.pinned)?state.pinned:[]).filter(x=>x!==id);if(on)list.unshift(id);
    if(persist({...state,pinned:list.slice(0,20)})){renderPin();renderTree();say(on?T('已置顶这段对话，导航最上方可以直接找到。'):T('已取消置顶。'),'success');}
  };

  // ---------- 新进度：自动同步 ----------
  // 每 15 秒（以及切回软件窗口时）只比对记录版本号（文件大小 + 修改时间），不读全文；有变化就自动读取最新记录，草稿不会被改。
  // 正在起草或生成、正在设置里改档案、或在设置里关掉了自动同步时，改为在标题下方提示，空闲后再同步。
  // Codex 运行中记录写得很频繁，两次自动同步至少间隔 30 秒，避免反复读取大文件。
  let watching=false,lastNotified='',lastAutoSync=0;
  const AUTO_SYNC_GAP=30000;
  async function checkForUpdates(){
    const id=draft.sourceThreadId;
    if(watching||syncing||!id||!workspaceVisible()||typeof window.projectCodex.stat!=='function'||document.visibilityState==='hidden')return;
    watching=true;
    try{
      const r=await window.projectCodex.stat(id);if(id!==draft.sourceThreadId)return;
      const changed=!!(r?.recordVersion&&draft.snapshotVersion&&r.recordVersion!==draft.snapshotVersion);
      if(!changed){if(hasUpdate){hasUpdate=false;updateCard();}return;}
      if(state.autoSync!==false&&!busy&&!session.active&&!$('settingsDialog').open){
        if(Date.now()-lastAutoSync<AUTO_SYNC_GAP)return;
        lastAutoSync=Date.now();
        if(await syncLatest({auto:true}))return;
      }
      if(!hasUpdate){hasUpdate=true;updateCard();}
      if(lastNotified!==r.recordVersion){lastNotified=r.recordVersion;if(!busy&&!session.active)say(state.autoSync===false?T('Codex 里这段对话有新进度，点标题下方的“有新进度”即可同步。'):T('Codex 里有新进度，空闲后会自动同步；也可以点标题下方的“有新进度”立即同步。'),'info');}
    }catch{}finally{watching=false;}
  }
  setInterval(checkForUpdates,15000);window.addEventListener?.('focus',()=>checkForUpdates());

  // ---------- 依据侧栏 ----------
  function renderAssessment(a){
    const labels={supported:'记录支持你的疑问',claimed_fixed:'声称已修复 · 仍需复验',uncertain:'证据不足 · 需要核实'};
    $('assessmentBadge').textContent=a?T(labels[a.status]):T('等待核对');$('assessmentBadge').dataset.kind=a?.status||'pending';
    $('assessmentSummary').textContent=a?.summary?T(a.summary):T('输入一个疑问，先查看最新聊天中有什么证据，再决定怎样纠正。');
    $('assessmentEvidence').replaceChildren();
    for(const e of a?.evidence||[]){
      const item=node('div','evidence-item');
      item.append(node('small','',(e.sourceTitle?'【'+e.sourceTitle+'】 ':'')+(e.role==='user'?T('你的消息'):(e.channel==='commentary'?T('Codex 进度'):T('Codex 回复')))+' · '+(e.timestamp||T('时间未知'))),node('blockquote','',e.quote),node('p','',e.interpretation));
      $('assessmentEvidence').append(item);
    }
    $('assessmentChecks').textContent=(a?.checks||[]).map(t=>'· '+t).join('\n');$('assessmentLimit').textContent=T(a?.limitation||'文字核对不等于已检查实际画面。');
  }
  function renderResearch(research){
    $('researchSources').replaceChildren();$('researchTopic').textContent='';$('researchQueries').textContent='';$('researchUsage').textContent='';$('researchCount').textContent='';$('researchState').dataset.state='';
    if(!research?.attempted&&!research?.verified){$('researchState').textContent=T('尚未查资料；起草前会先核对记录并检索相关正文。');return;}
    if(research.verified){
      $('researchCount').textContent=T('· {n} 页',{n:research.sources.length});
      $('researchState').textContent=(research.reused?T('沿用起草时的资料 · '):research.cached?T('复用已读资料 · '):'')+T('已读取 {n} 页资料，展开查看正文与读取范围',{n:research.sources.length});
    }else{
      $('researchState').dataset.state='limited';
      $('researchState').textContent=T('未读到相关资料（{reason}），本轮仅依据对话记录与核对结论起草，不引用网页内容。',{reason:T(research.limited||'没有可用正文')});
    }
    $('researchTopic').textContent=[research.topic,(research.questions||[]).join(en?'; ':'；')].filter(Boolean).join('\n');
    for(const source of research.sources||[]){
      const item=node('details'),summary=node('summary'),link=node('a','',source.title);
      link.href=source.url;link.onclick=e=>{e.preventDefault();window.electronAPI.shell.openExternal(source.url).catch(()=>say(T('打开链接失败，请复制来源地址。'),'error'));};
      summary.append(link);item.append(summary,node('p','',source.url+'\n'+T('阅读时间：{time} · {how}',{time:source.readAt,how:T(source.discovery)})+'\n'+T(source.limitation||'官方文档文字')),node('pre','excerpt',source.excerpt));
      $('researchSources').append(item);
    }
    const lines=[];
    if(research.queries?.length)lines.push(T('检索词：'),...research.queries);
    for(const s of research.searches||[])lines.push(s.error?T('搜索未返回可用结果，已另行验证官方候选页面。'):T('搜索返回 {n} 项（仅相关且读到正文的来源计入上方）。',{n:s.results}));
    if(research.failures?.length)lines.push(T('另有 {n} 个候选页面未读到相关正文。',{n:research.failures.length}),...research.failures.map(f=>T('未读到：{url} · {error}',{url:f.url,error:T(f.error)})));
    $('researchQueries').textContent=lines.join('\n');
    $('researchUsage').textContent=(research.cached?T('复用资料，未新增核对请求；原用量：'):T('核对与检索 · '))+usageText(research.planningUsage);
  }
  async function refreshContext(p,isCurrent=()=>true,runId){
    let fresh=p;
    if(p.sourceThreadId){
      progress.update(runId,'sync','正在读取这段 Codex 对话的最新本地记录…');say(T('正在读取这段 Codex 对话的最新本地记录…'),'busy');
      const c=await window.projectCodex.read(p.sourceThreadId);if(!isCurrent())throw Error('输入已变化，旧记录未应用');
      fresh=window.IssueReview.mergeSnapshot(p,c);
      if(draft.id===p.id){draft={...draft,...Object.fromEntries(['recentReplies','recentMessages','snapshotAt','snapshotVersion','lastMessageAt','sourceActivity','sourceTruncated'].map(k=>[k,fresh[k]]))};hasUpdate=false;$('conversation').value=fresh.conversation;$('focusOutput').value=fresh.focusOutput;replyOptions();updatePreview();updateCard();saveDraft();}
    }
    const ids=window.ContextBundle.selectedIds(p);
    if(ids.length){
      progress.update(runId,'sync',T('正在读取 {n} 个参考对话的最新记录…',{n:ids.length}));
      const snapshots=await Promise.all(ids.map(async id=>{try{return await window.projectCodex.read(id);}catch(e){throw Error(T('参考对话“{title}”读取失败：{error}。请检查或取消关联后重试。',{title:chats.find(c=>c.id===id)?.title||id,error:E(e)}));}}));
      if(!isCurrent())throw Error('参考来源已变化，旧记录未应用');fresh={...fresh,referenceConversations:window.ContextBundle.build(snapshots,p.goal)};
      if(draft.id===p.id){draft.referenceSummary=fresh.referenceConversations.map(r=>({title:r.title,threadId:r.threadId,readAt:r.readAt,truncated:r.truncated}));renderReferenceSummary();saveDraft();}
    }else fresh={...fresh,referenceConversations:[]};
    return fresh;
  }
  let syncing=false;
  // 手动同步会作废正在等待的建议；自动同步只更新对话记录，不打断你正在看的建议或正在输入的草稿。
  async function syncLatest({auto=false}={}){
    if(busy||syncing||!draft.sourceThreadId)return false;
    syncing=true;$('syncCurrent').disabled=$('syncChat').disabled=true;$('syncCurrent').classList.toggle('spinning',true);$('syncChat').classList.toggle('spinning',true);
    if(!auto)invalidateSuggestion();
    const id=draft.id,revision=session.revision;
    try{
      await refreshContext({...draft,...values()},()=>draft.id===id&&(auto||session.revision===revision));
      if(!auto)renderAssessment(null);
      say(auto?T('已自动同步 Codex 里的新进度（{time}），草稿未改动。',{time:clock(Date.now())}):T('最新本地记录已同步；草稿未改动。'),'success');return true;
    }catch(e){if(!auto)say(T('同步失败：{error}',{error:E(e)}),'error');return false;}
    finally{syncing=false;$('syncCurrent').disabled=$('syncChat').disabled=busy;$('syncCurrent').classList.toggle('spinning',false);$('syncChat').classList.toggle('spinning',false);}
  }
  $('syncCurrent').onclick=$('syncChat').onclick=async()=>{
    if(busy||syncing)return;if(!draft.sourceThreadId){say(T('请先从项目导航选择一个 Codex 对话。'),'warn');return;}
    await syncLatest();
  };
  function saveDraft(){
    const p={...draft,...values()};if(!p.name.trim())p.name=T('Codex 对话');
    if(Object.values(values()).join('').length>76000){say(T('资料超过 76000 字符，请删减无关内容。'),'error');return false;}
    if(persist({...state,enabled:$('enabled').checked,selected:p.id,engine:engine(),...(engine()==='codex'?{lastCodexModel:$('modelSelect').value}:{lastModelId:$('modelSelect').value}),profiles:state.profiles.filter(x=>x.id!==p.id).concat(p)})){draft=p;dirty=false;return true;}return false;
  }
  const suggestionKey=(p,model)=>JSON.stringify([model,...fields.map(k=>p[k]||'')]);
  async function researchFor(profile,model,isCurrent=()=>true,runId,options={}){
    const evidence=await window.ResearchAssistant.prepare(window.projectCodex,llmFor(model),model,profile,{
      ...options,isCurrent,
      onPhase:phase=>{if(isCurrent())progress.update(runId,phase);},
      onAssessment:a=>{if(isCurrent()){profile.assessment=a;draft.assessment=a;renderAssessment(a);}},
      onStatus:text=>{if(isCurrent()){progress.update(runId,null,text);$('researchState').textContent=T(text);say(T(text),'busy');}},
      onUsage:usage=>{if(isCurrent())$('researchUsage').textContent=T('核对与检索 · ')+usageText(usage);}
    });
    if(isCurrent())renderResearch(evidence);return evidence;
  }

  // ---------- 建议草稿 ----------
  // 建议框把“你已写的前缀”和“建议补充的部分”分开显示；生成中显示为灰色预览，不能接受。
  function showSuggestion(text,prefix,{pending=false}={}){
    const parts=[];if(prefix)parts.push(node('span','prefix',prefix));parts.push(node('span','addition',text.startsWith(prefix)?text.slice(prefix.length):text));
    $('suggestionText').replaceChildren(...parts);$('suggestionBox').dataset.state=pending?'pending':'ready';$('suggestionState').textContent=pending?T('· 正在生成…'):T('· 等你确认');
    $('acceptSuggestion').disabled=pending;$('suggestionBox').hidden=false;$('draftEmpty').hidden=true;
  }
  function hideSuggestion(){$('suggestionBox').hidden=true;$('draftEmpty').hidden=false;$('draftEmpty').textContent=T('写下疑问，点击下方“核对并起草”。核对依据会显示在侧栏。');}
  const session=window.CodexPersonalizer.createSuggestionSession({
    request:async(data,onUsage,isCurrent)=>{
      data.profile=await refreshContext(data.profile,isCurrent,data.runId);
      data.profile.research=await researchFor(data.profile,data.model,isCurrent,data.runId);
      if(!isCurrent())throw Error('草稿已变化');
      data.generationRequested=true;progress.update(data.runId,'generate','核对完成，正在等待模型返回建议草稿…');
      const prefix=data.profile.goal;
      return window.CodexPersonalizer.suggest(llmFor(data.model),data.model,data.profile,text=>{if(isCurrent())showSuggestion(text,prefix,{pending:true});progress.update(data.runId,'generate',T('正在接收建议草稿，已收到 {n} 字…',{n:Math.max(0,text.length-prefix.length)}));},onUsage);
    },
    onStart:data=>{progress.update(data.runId,'sync','正在刷新记录并核对你的疑问…');setOutputTab('draft');renderAssessment(null);$('draftEmpty').textContent=T('正在刷新记录并核对你的疑问，可以继续输入…');say(T('正在读最新对话，帮你接着写…你可以继续输入。'),'busy');$('suggestionUsage').textContent=T('本次建议 Token：等待接口返回…');},
    onUsage:(usage,data,current)=>{
      data.usage=usage;
      if(data.profile.id===draft.id&&data.profile.sourceThreadId===draft.sourceThreadId&&workspaceVisible())$('suggestionUsage').textContent=(current?'':T('上一请求（建议已过时） · '))+usageText(usage);
    },
    onResult:(text,data,revision)=>{
      suggestion={text,prefix:data.profile.goal,revision};showSuggestion(text,data.profile.goal);
      draft.suggestion={text,prefix:data.profile.goal,key:data.key,usage:data.usage??null,researched:true};draft.research=data.profile.research;draft.assessment=data.profile.research.assessment;
      draft.suggestionUsage=data.usage??null;
      if(saveDraft())say(T('建议已准备好。在输入框末尾按 Tab 接受，也可继续输入调整方向。'),'success');
      $('suggestionUsage').textContent=usageText(data.usage??null);progress.finish(data.runId,'success',data.profile.research.verified?'建议草稿已准备好，按 Tab 接受后可继续修改。':'建议草稿已准备好（本轮未读到网页资料，仅依据对话记录）。');
    },
    onError:(error,data)=>{
      hideSuggestion();progress.finish(data.runId,'error',T('{error}。可点击“核对并起草”重试。',{error:E(error)}));$('draftEmpty').textContent=T('本轮未完成，请查看上方提示后重试。');
      $('researchState').textContent=T('本轮检索／生成未完成，未提供新建议。');say(T('建议生成失败：{error}。可点击“核对并起草”重试。',{error:E(error)}),'error');
      $('suggestionUsage').textContent=data.generationRequested?usageText(null):T('草稿模型尚未调用；已发生的检索规划用量见“知识依据与来源”。');
    }
  });
  function invalidateSuggestion(){progress.cancelSuggestion();clearTimeout(suggestionTimer);session.invalidate();suggestion=null;hideSuggestion();if(session.active)window.projectCodex.cliCancel().catch(()=>{});}
  function queueSuggestion(delay=2400,force=false){
    clearTimeout(suggestionTimer);
    if(!workspaceVisible()||busy||composing||(!force&&!$('autoSuggest').checked))return;
    suggestionTimer=setTimeout(()=>{
      suggestionTimer=null;
      if(!workspaceVisible()||busy||composing)return;
      const p=withPrefs({...draft,...values()}),model=$('modelSelect').value,key=suggestionKey(p,model);
      if(!p.conversation.trim()&&!p.focusOutput.trim()){if(force)say(T('请先从左侧选择一个 Codex 对话，或在设置里粘贴对话内容。'),'warn');return;}
      if(!force&&p.acceptedSuggestion===p.goal)return;
      if(!p.sourceThreadId&&!force&&p.suggestion?.key===key&&p.suggestion.researched){suggestion={text:p.suggestion.text,prefix:p.goal,revision:session.revision};showSuggestion(suggestion.text,suggestion.prefix);renderResearch(p.research);say(T('已恢复上次有资料依据的建议，未重复请求模型。按 Tab 接受。'));return;}
      try{window.CodexPersonalizer.buildMessages(p,{suggestion:true});if(!model)throw Error('请先选择可用的模型（Codex 需先登录，API 需先启用模型）。');if(!saveDraft())return;suggestionRunId=progress.begin('suggestion');session.run({profile:p,model,key,runId:suggestionRunId});}
      catch(e){say(E(e),'warn');}
    },delay);
  }
  function acceptSuggestion(){
    if(!suggestion||suggestion.revision!==session.revision||suggestion.prefix!==$('goal').value)return;
    progress.reset();$('goal').value=suggestion.text;draft.acceptedSuggestion=suggestion.text;delete draft.suggestion;invalidateSuggestion();dirty=true;updatePreview();
    $('draftEmpty').textContent=T('草稿已填入上方编辑区，可直接修改，再生成完整提示词。');if(saveDraft())say(T('草稿已填入。按具体情况修改后，点击“生成完整提示词”。'),'success');
    $('goal').focus();$('goal').setSelectionRange($('goal').value.length,$('goal').value.length);
  }
  $('acceptSuggestion').onclick=acceptSuggestion;
  $('dismissSuggestion').onclick=()=>{invalidateSuggestion();delete draft.suggestion;draft.acceptedSuggestion=$('goal').value;saveDraft();say(T('已忽略。继续输入会给出新建议。'));};
  $('suggestButton').onclick=()=>{invalidateSuggestion();queueSuggestion(0,true);};
  $('refreshResearch').onclick=()=>{window.ResearchAssistant.clearCache();delete draft.research;delete draft.suggestion;invalidateSuggestion();renderResearch(null);queueSuggestion(0,true);};
  $('goal').addEventListener('compositionstart',()=>{composing=true;invalidateSuggestion();});
  $('goal').addEventListener('compositionend',()=>{composing=false;queueSuggestion();});
  $('goal').addEventListener('keydown',e=>{
    if(window.CodexPersonalizer.canAcceptSuggestion(suggestion,{key:e.key,value:$('goal').value,start:$('goal').selectionStart,end:$('goal').selectionEnd,revision:session.revision,isComposing:composing||e.isComposing,shiftKey:e.shiftKey,ctrlKey:e.ctrlKey,altKey:e.altKey,metaKey:e.metaKey})){e.preventDefault();acceptSuggestion();}
    else if(e.key==='Escape'&&(suggestion||suggestionTimer||session.active)){e.preventDefault();e.stopPropagation();$('dismissSuggestion').click();}
    else if(e.key==='Enter'&&e.ctrlKey&&e.shiftKey&&!e.isComposing){e.preventDefault();$('generate').click();}
    else if(e.key==='Enter'&&e.ctrlKey&&!e.isComposing){e.preventDefault();$('suggestButton').click();}
  });
  const copyShortcut=e=>{if(e.key==='Enter'&&e.ctrlKey&&!e.isComposing){e.preventDefault();if(e.shiftKey&&!$('openCodex').hidden)$('openCodex').click();else $('copyResult').click();}};
  $('result').addEventListener('keydown',copyShortcut);$('resultView').addEventListener('keydown',copyShortcut);
  $('modelSelect').onchange=()=>{updateModelLabel();renderEffort();invalidateSuggestion();queueSuggestion();};
  $('effortSelect').onchange=()=>{invalidateSuggestion();if(persist({...state,codexEffort:$('effortSelect').value})){updateEngineSummary();say(T('推理强度已改为“{level}”，下一次请求生效。',{level:T(effortNames[$('effortSelect').value])}));}};
  $('autoSuggest').onchange=()=>{invalidateSuggestion();persist({...state,autoSuggest:$('autoSuggest').checked});queueSuggestion();};
  $('autoSync').checked=state.autoSync!==false;
  $('autoSync').onchange=()=>{if(persist({...state,autoSync:$('autoSync').checked})){say($('autoSync').checked?T('已开启自动同步：Codex 里有新进度时自动读取最新记录。'):T('已关闭自动同步：有新进度时只在标题下方提示。'),'success');if($('autoSync').checked){lastAutoSync=0;checkForUpdates();}}};
  $('stylePrefs').onchange=()=>{if(persist({...state,stylePrefs:$('stylePrefs').value.trim().slice(0,600)}))say(T('写法偏好已保存，下一次起草和生成时生效。'),'success');};
  $('intentConfig').onchange=()=>{
    const r=parseIntents($('intentConfig').value);
    if(r.error){$('intentMessage').textContent=r.error;$('intentMessage').dataset.state='error';return;}
    if(persist({...state,intents:r.list})){intents=r.list;renderIntentChips();$('intentMessage').textContent=T('已保存 {n} 个按钮。',{n:r.list.length});$('intentMessage').dataset.state='';}
  };
  $('intentReset').onclick=()=>{if(persist({...state,intents:DEFAULT_INTENTS})){intents=DEFAULT_INTENTS.slice();renderIntentChips();$('intentConfig').value=intentText();$('intentMessage').textContent=T('已恢复默认按钮。');$('intentMessage').dataset.state='';}};

  // ---------- 完整提示词 ----------
  function optimizationLock(locked){busy=locked;const navigation=new Set(['navToggle','navClose','contextToggle','contextClose','draftTab','fullTab','backToDraft','settingsButton','settingsClose','runCancel']);for(const n of root.querySelectorAll('input,textarea,select,button'))n.disabled=locked&&!navigation.has(n.id);renderTree();renderPin();}
  // 停止：起草阶段直接作废本轮；完整提示词阶段终止 Codex 进程，恢复上一次结果，迟到的返回不会写入。
  function stopRun(){
    if(fullRun){
      const run=fullRun;run.cancelled=true;fullRun=null;window.projectCodex.cliCancel().catch(()=>{});
      progress.finish(run.runId,'cancelled','已停止生成，草稿和之前的结果都保留。');
      setResult(draft.generatedPrompt||'');$('tokenUsage').textContent=draft.generatedPrompt?usageText(draft.tokenUsage):T('生成后显示本次 Token 用量');
      optimizationLock(false);setOutputTab('full');say(T('已停止生成完整提示词。'),'warn');
    }else{progress.finish(suggestionRunId,'cancelled','已停止本轮起草，草稿未改动。');invalidateSuggestion();$('suggestionUsage').textContent='';say(T('已停止本轮起草。'),'warn');}
  }
  $('runCancel').onclick=stopRun;
  $('generate').onclick=async()=>{
    if(busy)return;
    const run={cancelled:false,runId:null};let usage=null,started=false,generationRequested=false;
    const live=()=>!run.cancelled,alive=()=>{if(run.cancelled)throw Error('已停止生成');};
    try{
      let snapshot=withPrefs({...draft,...values()});const model=$('modelSelect').value;
      if(!snapshot.goal.trim())throw Error('请先按 Tab 接受草稿，或写下本轮要求，再生成完整提示词。');
      window.CodexPersonalizer.buildMessages(snapshot);if(!model)throw Error('请先选择已启用的模型。');
      invalidateSuggestion();if(!saveDraft())return;optimizationLock(true);started=true;fullRun=run;run.runId=progress.begin('full');await session.settled();alive();setOutputTab('full');
      resultMode='read';setResult('');$('resultBox').hidden=false;$('tokenUsage').textContent=T('完整提示词 Token：等待接口返回…');say(T('正在结合你修改的草稿、项目上下文和具体 Codex 输出，生成完整提示词…'),'busy');
      snapshot=await refreshContext(snapshot,live,run.runId);alive();
      // 同一对话、同一组参考来源下，沿用起草时已核对的结论与资料，避免再等一轮检索。
      snapshot.research=await researchFor(snapshot,model,live,run.runId,{reuse:snapshot.research});alive();draft.research=snapshot.research;
      generationRequested=true;progress.update(run.runId,'generate','资料核对完成，正在等待模型返回完整提示词…');
      const result=await window.CodexPersonalizer.generate(llmFor(model),model,snapshot,text=>{if(run.cancelled)return;setResult(text);progress.update(run.runId,'generate',T('正在接收完整提示词，已收到 {n} 字…',{n:text.length}));},value=>{usage=value;});alive();
      keepCurrentVersion();rememberVersion({text:result,goal:snapshot.goal,at:Date.now(),model,usage});
      draft.generatedPrompt=result;draft.generatedGoal=snapshot.goal;draft.tokenUsage=usage;draft.generatedModel=model;draft.generatedAt=Date.now();draft.acceptedSuggestion=snapshot.goal;delete draft.suggestion;
      setResult(result);$('tokenUsage').textContent=usageText(usage);
      if(saveDraft())say(T('完整提示词已生成，已结合当前草稿和上下文。检查后复制回 Codex。'),'success');
      $('resultView').scrollTop=0;progress.finish(run.runId,'success','完整提示词已生成。检查后即可复制，或按 Ctrl+Enter 复制。');
    }catch(e){
      if(run.cancelled)return;
      progress.finish(run.runId,'error',T('{error}。返回草稿后可以重新生成。',{error:E(e)}));
      if(started){setResult(draft.generatedPrompt||'');$('tokenUsage').textContent=generationRequested?usageText(usage):T('完整提示词尚未调用；检索规划的用量见“知识依据与来源”。');}
      say(T('生成失败：{error}',{error:E(e)}),'error');
    }finally{if(fullRun===run){fullRun=null;optimizationLock(false);}if(!run.cancelled){if(started)setOutputTab('full');$('copyResult').disabled=!$('result').value.trim();}}
  };
  async function copyText(text){try{await navigator.clipboard.writeText(text);return true;}catch{return false;}}
  let copyTimer=null;
  $('copyResult').onclick=async()=>{
    if(!$('result').value.trim())return;
    if(await copyText($('result').value)){say(T('完整提示词已复制，可以粘贴回 Codex。'),'success');$('copyLabel').textContent=T('已复制');clearTimeout(copyTimer);copyTimer=setTimeout(()=>{$('copyLabel').textContent=T('复制提示词');},1600);}
    else{setResultMode('edit');$('result').select();say(T('请按 Ctrl+C 复制选中的提示词。'),'warn');}
  };
  // 复制并回到 Codex：打开 Codex 桌面端里的这段对话。提示词不长时直接填进输入框（不发送），否则从剪贴板粘贴。
  $('openCodex').onclick=async()=>{
    const text=$('result').value.trim();if(!text||!draft.sourceThreadId)return;
    const copied=await copyText($('result').value);$('openCodex').disabled=true;
    try{
      const r=await window.projectCodex.openThread(draft.sourceThreadId,text);
      say(r?.prefilled?T('已打开 Codex 中的这段对话，提示词已填进输入框（未发送），检查后再发送。'):copied?T('已复制，并打开 Codex 中的这段对话；在输入框按 Ctrl+V 粘贴。'):T('已打开 Codex 中的这段对话；提示词较长且未能自动复制，请回到这里按 Ctrl+C 复制。'),'success');
    }catch(e){say(T('打开 Codex 失败：{error}',{error:E(e)})+(copied?T('。提示词已复制，可手动切换到对应对话粘贴。'):''),'error');}
    finally{$('openCodex').disabled=busy||!$('result').value.trim();}
  };

  // ---------- 完整提示词历史版本 ----------
  // 每段对话保留最近 5 版；手动改过的内容在重新生成或恢复旧版前也会先存一份。
  const HISTORY_MAX=5;
  function rememberVersion(entry){const list=(draft.promptHistory||[]).filter(h=>h.text!==entry.text);list.unshift({...entry,text:String(entry.text).slice(0,30000)});draft.promptHistory=list.slice(0,HISTORY_MAX);}
  function keepCurrentVersion(){
    const current=String(draft.generatedPrompt||''),list=draft.promptHistory||[];
    if(!current.trim()||list.some(h=>h.text===current))return;
    const edited=list.length>0;rememberVersion({text:current,goal:draft.generatedGoal||'',at:edited?Date.now():(draft.generatedAt||null),model:draft.generatedModel||'',usage:draft.tokenUsage,edited});
  }
  function renderHistory(){
    const list=draft.promptHistory||[],current=$('result').value;
    $('historyBox').hidden=!list.some(h=>h.text!==current);$('historyCount').textContent=list.length?'· '+list.length:'';
    $('historyList').replaceChildren(...list.map(h=>{
      const isCurrent=h.text===current,item=node('div','history-item'+(isCurrent?' current':'')),meta=node('div','history-meta');
      meta.append(node('span','',h.at?relativeTime(h.at):T('更早')));if(h.model)meta.append(node('span','',String(h.model).replace(/^codex:/,'')));meta.append(node('span','',T('{n} 字',{n:h.text.length})));
      if(h.edited)meta.append(node('span','history-tag',T('手动修改')));if(isCurrent)meta.append(node('span','history-tag now',T('当前')));
      const body=node('div','history-text');body.append(meta,node('div','history-preview',h.text.replace(/\s+/g,' ').slice(0,140)));
      const copy=node('button','quiet',T('复制'));copy.onclick=async()=>{if(await copyText(h.text))say(T('这一版已复制。'),'success');else say(T('复制失败，请先恢复这一版再复制。'),'warn');};
      item.append(body,copy);
      if(!isCurrent){const back=node('button','',T('恢复'));back.onclick=()=>restoreVersion(h);item.append(back);}
      return item;
    }));
  }
  function restoreVersion(h){
    if(busy)return;keepCurrentVersion();
    setResult(h.text);Object.assign(draft,{generatedPrompt:h.text,generatedGoal:h.goal,generatedModel:h.model,tokenUsage:h.usage,generatedAt:h.at});
    $('tokenUsage').textContent=usageText(h.usage);saveDraft();setOutputTab('full');const when=h.at?relativeTime(h.at):'';
    say(when?T('已恢复{when}的版本；恢复前的内容也保存在历史里。',{when:(!en&&/^\d/.test(when)?' ':'')+when}):T('已恢复这一版本；恢复前的内容也保存在历史里。'),'success');
  }

  // ---------- 档案与本地存储 ----------
  function profileOptions() {
    const blank=node('option','',T('选择已保存档案'));blank.value='';$('profiles').replaceChildren(blank);
    for(const p of state.profiles){const o=node('option','',p.name || T('未命名'));o.value=p.id;$('profiles').append(o);}
    $('profiles').value=draft.id;
  }
  function label() { const p=profile();$('launchLabel').textContent=p?T('返回提示词工作台 · {name}',{name:p.name}):T('返回提示词工作台'); }
  function persist(next) {
    try {localStorage.setItem(KEY,JSON.stringify(next));state=next;storageError='';profileOptions();label();return true;}
    catch {say(T('保存失败：本地存储不可用或已满，请导出备份。'),'error');return false;}
  }

  // ---------- 项目导航 ----------
  function chatButton(c,{showProject=false}={}){
    const selected=c.id===draft.sourceThreadId,b=node('button','chat'+(selected?' selected':''));b.dataset.chatId=c.id;b.title=T(c.title)+'\n'+(c.cwd||'');b.disabled=busy;b.onclick=()=>chooseChat(c);
    if(selected)b.setAttribute('aria-current','true');
    b.append(node('span','chat-title',T(c.title)));if(c.archived)b.append(node('span','chat-tag',T('归档')));
    if(c.hasRecord===false){b.className+=' no-record';b.append(node('span','chat-tag',T('无记录')));b.title+='\n'+T('本机没有这段对话的文字记录，暂时无法读取');}
    // 置顶和最近活跃里不占标题的位置，项目名放进悬停提示。
    if(showProject&&c.projectName)b.title=projectLabel(c.projectName)+' · '+b.title;
    const when=relativeTime(c.updated_at);if(when)b.append(node('span','chat-time',when));
    return b;
  }
  function groupSection(key,name,list,{badge,hue,special=false,limit=list.length,onMore,onLess,searching=false}={}){
    const section=node('details','group'+(special?' special':''));section.dataset[special?'special':'projectId']=key;section.open=searching||!closed.has(key);
    // 搜索时强制展开，不记作用户手动展开或收起。
    section.addEventListener('toggle',()=>{if(searching)return;if(section.open)closed.delete(key);else closed.add(key);});
    const summary=node('summary'),mark=node('span','group-badge',badge);mark.dataset.hue=String(hue);
    summary.append(mark,node('span','group-name',name),node('span','group-count',String(list.length)));section.append(summary);
    for(const c of list.slice(0,limit))section.append(chatButton(c,{showProject:special}));
    if(onMore&&list.length>limit){const more=node('button','more',T('展开其余 {n} 个对话',{n:list.length-limit}));more.onclick=onMore;section.append(more);}
    else if(onLess){const less=node('button','more',T('收起'));less.onclick=onLess;section.append(less);}
    return section;
  }
  function renderTree() {
    const term=$('chatSearch').value.trim().toLowerCase();
    const visible=chats.filter(c => ($('showArchived').checked || !c.archived) && (c.title+' '+(c.searchText||'')+' '+c.projectName+' '+projectLabel(c.projectName)+' '+c.cwd).toLowerCase().includes(term));
    const matches=$('recordOnly').checked?visible.filter(c=>c.hasRecord!==false):visible,hiddenCount=visible.length-matches.length;
    const groups=new Map();for(const c of matches){if(!groups.has(c.projectId))groups.set(c.projectId,{name:projectLabel(c.projectName),order:c.projectOrder,chats:[]});groups.get(c.projectId).chats.push(c);}
    $('tree').replaceChildren();
    // 搜索时只按项目列出；平时在最上方加“置顶”和“最近活跃”。
    if(!term){
      const pins=pinnedIds(),pinned=matches.filter(c=>pins.has(c.id));
      if(pinned.length)$('tree').append(groupSection('special:pinned',T('置顶'),pinned,{badge:T('顶'),hue:2,special:true}));
      if(matches.length>8){const recent=matches.filter(c=>!pins.has(c.id)).sort((a,b)=>timeOf(b.updated_at)-timeOf(a.updated_at)).slice(0,5);if(recent.length)$('tree').append(groupSection('special:recent',T('最近活跃'),recent,{badge:T('近'),hue:4,special:true}));}
    }
    for(const [id,g] of [...groups].sort((a,b)=>a[1].order-b[1].order)) {
      const all=!!term||expanded.has(id),section=groupSection(id,g.name,g.chats,{badge:[...String(g.name||'?').trim()][0]?.toUpperCase()||'?',hue:hueOf(g.name),limit:all?g.chats.length:5,
        onMore:()=>{expanded.add(id);renderTree();},onLess:!term&&expanded.has(id)&&g.chats.length>5?()=>{expanded.delete(id);renderTree();}:null,searching:!!term});
      $('tree').append(section);
    }
    $('listInfo').textContent=(matches.length?T('共 {g} 个分组 · {n} 个对话',{g:groups.size,n:matches.length}):chats.length?T('没有匹配的对话'):T('尚无本地对话。请先在 Codex 桌面端打开对话，再点刷新。'))+(hiddenCount?T('；另有 {n} 个没有本地记录，已隐藏',{n:hiddenCount}):'');
    return [...$('tree').children].flatMap(s=>[...(s.children||[])]).find(n=>n.dataset?.chatId===draft.sourceThreadId&&draft.sourceThreadId);
  }
  async function loadChats() {
    $('loadChats').disabled=true;$('loadChats').classList.toggle('spinning',true);$('listInfo').textContent=T('正在读取 Codex 项目…');
    try {const first=!loaded;chats=await window.projectCodex.list();if(first){for(const c of chats)if(c.projectId!==draft.codexProjectId)closed.add(c.projectId);}loaded=true;const selected=renderTree();if(first)selected?.scrollIntoView?.({block:'nearest'});}
    catch(e){$('listInfo').textContent=T('读取失败：{error}',{error:E(e)});}
    finally {$('loadChats').disabled=false;$('loadChats').classList.toggle('spinning',false);}
  }
  async function chooseChat(chat) {
    if(busy)return;if(dirty&&!saveDraft())return;
    invalidateSuggestion();busy=true;hasUpdate=false;let imported=false,isNew=false;const version=++loadVersion;$('save').disabled=true;say(T('正在读取这段对话…'),'busy');renderTree();
    try {
      const c=await window.projectCodex.read(chat.id);if(version!==loadVersion)return;
      const saved=window.IssueReview.profileForChat(state.profiles,chat,crypto.randomUUID());isNew=!saved.sourceThreadId;
      fill(saved);draft={...draft,...window.IssueReview.mergeSnapshot({...draft,...values()},c),codexProjectId:chat.projectId,projectName:chat.projectName,sourceThreadId:chat.id,sourceTitle:T(chat.title)};
      $('name').value=saved.name||(chat.projectId==='ungrouped'?T(chat.title).slice(0,80):chat.projectName);
      $('background').value=saved.background||T('项目路径：{path}',{path:c.cwd});$('conversation').value=c.text;$('focusOutput').value=draft.focusOutput;
      replyOptions();$('enabled').checked=true;dirty=true;updatePreview();updateCard();profileOptions();
      if(isNew)setOutputTab('draft');
      say(isNew?T('已读取 {n} 条消息。写下你的疑问，或点击“核对并起草”。',{n:c.includedMessages}):T('已恢复这段对话自己的草稿和结果；聊天记录已同步，重新起草会重新核对。'),'success');
      imported=true;mobileNavOpen=false;renderNav();$('goal').focus();
    }catch(e){say(T('读取失败：{error}',{error:E(e)}),'error');}
    finally{busy=false;$('save').disabled=false;$('suggestButton').disabled=false;renderTree();renderPin();if(imported){saveDraft();if(isNew)queueSuggestion(150);}}
  }
  async function openWorkspace(autoSuggest=true){
    if(!dirty)fill(profile());profileOptions();
    workspace.hidden=false;$('launch').hidden=true;
    if(legacyApp){legacyApp.inert=true;legacyApp.setAttribute('aria-hidden','true');}
    renderTree();if(!loaded)loadChats();await loadModels();if(autoSuggest)queueSuggestion(150);
  }
  $('launch').onclick=()=>openWorkspace();
  $('close').onclick=()=>{if(busy){say(T('正在处理本轮请求，请稍候。'),'warn');return;}if(dirty&&!saveDraft())return;invalidateSuggestion();showTools();};
  $('recordOnly').checked=state.recordOnly!==false;$('recordOnly').onchange=()=>{persist({...state,recordOnly:$('recordOnly').checked});renderTree();};
  $('chatSearch').oninput=renderTree;$('showArchived').onchange=renderTree;$('loadChats').onclick=loadChats;
  root.addEventListener('input',e=>{
    if(e.target.id==='result'){draft.generatedPrompt=$('result').value;saveDraft();$('copyResult').disabled=$('openCodex').disabled=!$('result').value.trim();renderHistory();return;}
    if(fields.includes(e.target.id)||e.target.id==='enabled'){
      invalidateSuggestion();dirty=true;if(e.target.id==='focusOutput')draft.focusMode='pinned';updatePreview();if(e.target.id==='conversation'||e.target.id==='focusOutput')updateCard();
      renderAssessment(null);$('assessmentBadge').textContent=T('待重新核对');$('researchState').textContent=T('草稿或资料已修改，下次生成将重新匹配知识依据。');
      say($('autoSuggest').checked?T('停顿后自动查资料并建议，也可按 Ctrl+Enter 立即起草。'):T('按 Ctrl+Enter 或点击“核对并起草”获取建议。'));queueSuggestion();
    }
  });
  $('save').onclick=()=>{if(saveDraft())say(T('档案已保存。'),'success');};
  $('profiles').onchange=()=>{const p=state.profiles.find(x=>x.id===$('profiles').value);if(!p)return;if(dirty&&!confirm(T('放弃未应用的修改并切换档案？'))){profileOptions();return;}fill(p);dirty=false;renderTree();queueSuggestion(150);};
  $('new').onclick=()=>{if(dirty&&!confirm(T('放弃修改并新建？')))return;fill(null);dirty=true;profileOptions();renderTree();$('name').focus();};
  $('remove').onclick=()=>{const p=state.profiles.find(x=>x.id===draft.id);if(!p||!confirm(T('删除此档案？不会删除 Codex 对话或项目文件。')))return;const profiles=state.profiles.filter(x=>x.id!==p.id);if(persist({...state,profiles,selected:state.selected===p.id?'':state.selected,enabled:state.selected===p.id?false:state.enabled})){fill(profile());dirty=false;profileOptions();renderTree();}};
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async()=>{try{const f=$('file').files[0];if(!f)return;if(f.size>240000)throw Error('文件太大，请先提取相关内容。');const t=await f.text();if(t.length>60000)throw Error('对话超过 60000 字符。');if($('conversation').value&&!confirm(T('替换当前对话内容？')))return;invalidateSuggestion();$('conversation').value=t;delete draft.suggestion;delete draft.acceptedSuggestion;delete draft.sourceThreadId;delete draft.sourceTitle;dirty=true;updatePreview();updateCard();say(T('已导入，准备建议。'),'success');queueSuggestion();}catch(e){say(E(e),'error');}finally{$('file').value='';}};
  $('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({...draft,...values()},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=T('项目提示词档案.json');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  loadIntents();renderIntentChips();
  fill(profile());profileOptions();label();openWorkspace(false);
})();
