const {execFile}=require('node:child_process');
const path=require('node:path');
const {fileURLToPath}=require('node:url');
const THREAD_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_URL=2000;
function threadUrl(id,prompt){
  if(typeof id!=='string'||!THREAD_ID.test(id))throw Error('无效的对话');
  const url=new URL('codex://threads/'+id.toLowerCase());
  if(typeof prompt==='string'&&prompt.trim()&&prompt.length<=4000){url.searchParams.set('prompt',prompt.replace(/\r\n/g,'\n').trim());if(url.href.length>MAX_URL)url.searchParams.delete('prompt');}
  return url;
}
function register(ipcMain, app) {
  const cli=require('./codex-cli.cjs');
  app.on?.('before-quit',()=>cli.cancelAll());
  ipcMain.handle('project-context-cli',async(event,action,payload)=>{
    let senderPath='';try{senderPath=fileURLToPath(event.senderFrame.url);}catch{}
    if(path.resolve(senderPath).toLowerCase()!==path.join(app.getAppPath(),'web-dist','index.html').toLowerCase())throw Error('仅允许本软件调用 Codex');
    if(action==='status')return cli.status();
    if(action==='login')return cli.openLogin();
    if(action==='cancel')return cli.cancel(event.sender.id);
    if(action==='generate')return cli.generate(payload,event.sender.id);
    throw Error('无效的 Codex 操作');
  });
  const bundledPython=path.join(process.resourcesPath,'python','python.exe');
  const python=require('node:fs').existsSync(bundledPython)?bundledPython:path.join(process.env.LOCALAPPDATA,'Programs','Python','Python312','python.exe');
  const researchCache=new Map();
  ipcMain.handle('project-context-research',async(event,plan)=>{
    let senderPath='';try{senderPath=fileURLToPath(event.senderFrame.url);}catch{}
    if(path.resolve(senderPath).toLowerCase()!==path.join(app.getAppPath(),'web-dist','index.html').toLowerCase())throw Error('仅允许本软件检索资料');
    const input=JSON.stringify(plan);
    if(input.length>12000||!Array.isArray(plan?.queries)||plan.queries.length>3)throw Error('检索请求无效');
    const cached=researchCache.get(input);if(cached&&Date.now()-cached.time<3600000)return {...cached.data,downloadCached:true};
    const script=path.join(process.resourcesPath,'project-context-tools','research_reader.py');
    const data=await new Promise((resolve,reject)=>{
      const child=execFile(python,[script],{windowsHide:true,timeout:90000,maxBuffer:1024*1024},(error,stdout)=>{
        if(error)return reject(Error('资料读取超时或失败，请检查网络后重试。'));
        try{const r=JSON.parse(stdout);if(!r.ok)return reject(Error(r.error));resolve(r.data);}catch{reject(Error('资料结果无法解析'));}
      });
      child.stdin.on('error',()=>{});child.stdin.end(input);
    });
    if(data.sources?.length){researchCache.set(input,{time:Date.now(),data});while(researchCache.size>12)researchCache.delete(researchCache.keys().next().value);}
    return data;
  });
  // 在 Codex 桌面端打开指定对话；prompt 只预填输入框，Codex 不会自动发送。
  // 只拼接固定的 codex://threads/<UUID>，链接过长时不带 prompt，由用户从剪贴板粘贴。
  ipcMain.handle('project-context-open',async(event,id,prompt)=>{
    let senderPath='';try{senderPath=fileURLToPath(event.senderFrame.url);}catch{}
    if(path.resolve(senderPath).toLowerCase()!==path.join(app.getAppPath(),'web-dist','index.html').toLowerCase())throw Error('仅允许本软件打开 Codex 对话');
    const url=threadUrl(id,prompt);
    await require('electron').shell.openExternal(url.href);
    return {prefilled:url.searchParams.has('prompt')};
  });
  ipcMain.handle('project-context-codex',async(event,action,id)=>{
    let senderPath='';
    try {senderPath=fileURLToPath(event.senderFrame.url);} catch {}
    if(path.resolve(senderPath).toLowerCase()!==path.join(app.getAppPath(),'web-dist','index.html').toLowerCase()) throw Error('仅允许本软件读取本机对话');
    if(!['list','read','stat'].includes(action) || (action!=='list' && !/^[0-9a-f-]{36}$/i.test(id||''))) throw Error('无效的对话请求');
    const script=path.join(process.resourcesPath,'project-context-tools','codex-reader.py');
    return new Promise((resolve,reject)=>execFile(python,[script,action,...(action!=='list'?[id]:[])],{windowsHide:true,timeout:20000,maxBuffer:8*1024*1024},(error,stdout)=>{
      if(error)return reject(Error('读取 Codex 失败，请确认本机 Python 与 Codex 记录可用。'));
      try {const result=JSON.parse(stdout);if(!result.ok)return reject(Error(result.error));resolve(result.data);}catch{reject(Error('Codex 返回数据无法解析'));}
    }));
  });
}
module.exports={register,threadUrl,MAX_URL};
