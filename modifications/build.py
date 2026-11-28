import pathlib,json,struct,hashlib,copy,argparse,os
from token_patch import patch_preload, patch_main, patch_adapter
root=pathlib.Path(__file__).resolve().parent
parser=argparse.ArgumentParser(description='Build the modified AGPL Prompt Optimizer archive')
parser.add_argument('--base',type=pathlib.Path,default=pathlib.Path(os.environ.get('LOCALAPPDATA',''))/'Programs'/'PromptOptimizer'/'resources'/'app.asar')
args=parser.parse_args()
source=args.base
raw=source.read_bytes();n=struct.unpack('<4I',raw[:16]);tree=json.loads(raw[16:16+n[3]])
def original(name): return (root/'original'/name).read_text(encoding='utf8')
helper=(root/'project-context.cjs').read_text(encoding='utf8').split("if (typeof module")[0]
helper+='''
function activeProjectContext() {
  let state;
  try { state=JSON.parse(window.localStorage.getItem(CONTEXT_KEY)||'null'); }
  catch { throw new Error('项目档案读取失败，请在项目与对话面板检查后再优化。'); }
  if(!state?.enabled) return null;
  const profile=state.profiles?.find(p=>p.id===state.selected);
  if(!profile) throw new Error('启用的项目档案不存在，请重新选择。');
  return {...profile, outputLang: state.lang==='en'?'en':'zh'};
}
contextBridge.exposeInMainWorld('projectCodex', {
  list:()=>ipcRenderer.invoke('project-context-codex','list'),
  read:(id)=>ipcRenderer.invoke('project-context-codex','read',id),
  stat:(id)=>ipcRenderer.invoke('project-context-codex','stat',id),
  openThread:(id,prompt)=>ipcRenderer.invoke('project-context-open',id,prompt),
  research:(plan)=>ipcRenderer.invoke('project-context-research',plan),
  cliStatus:()=>ipcRenderer.invoke('project-context-cli','status'),
  cliLogin:()=>ipcRenderer.invoke('project-context-cli','login'),
  cliGenerate:(request)=>ipcRenderer.invoke('project-context-cli','generate',request),
  cliCancel:()=>ipcRenderer.invoke('project-context-cli','cancel')
});
'''
preload=original('preload.js').replace("contextBridge.exposeInMainWorld('electronAPI',",helper+"\ncontextBridge.exposeInMainWorld('electronAPI',",1)
for method in ['optimizePrompt','optimizeMessage','optimizePromptStream','optimizeMessageStream']:
    needle=f'{method}: async (request'+(', callbacks' if method.endswith('Stream') else '')+') => {'
    assert preload.count(needle)==1,needle
    preload=preload.replace(needle,needle+'\n      request = enrich(request, activeProjectContext());',1)
for method in ['iteratePrompt','iteratePromptStream']:
    start=preload.index(method+': async (');end=preload.index('=> {',start)+4
    preload=preload[:end]+'\n      iterateInput = compose(iterateInput, activeProjectContext());'+preload[end:]
main=original('main.js');needle="const { autoUpdater } = require('electron-updater');"
main=main.replace(needle,needle+"\nrequire('./codex-bridge.cjs').register(ipcMain, app);")
html=original('web-dist/index.html').replace('</body>','<script src="./i18n.js"></script>\n<script src="./codex-personalizer.js"></script>\n<script src="./context-bundle.js"></script>\n<script src="./issue-review.js"></script>\n<script src="./research-assistant.js"></script>\n<script src="./run-progress.js"></script>\n<script src="./project-panel.js"></script>\n  </body>')
preload=patch_preload(preload)
main=patch_main(main)
replacements={'preload.js':preload.encode(),'main.js':main.encode(),'web-dist/index.html':html.encode(),'web-dist/project-panel.js':(root/'project-panel.js').read_bytes(),'codex-bridge.cjs':(root/'codex-bridge.cjs').read_bytes()}
replacements['web-dist/i18n.js']=(root/'i18n.js').read_bytes()
replacements['web-dist/codex-personalizer.js']=(root/'codex-personalizer.js').read_bytes()
replacements['web-dist/research-assistant.js']=(root/'research-assistant.js').read_bytes()
replacements['web-dist/run-progress.js']=(root/'run-progress.js').read_bytes()
replacements['web-dist/context-bundle.js']=(root/'context-bundle.js').read_bytes()
replacements['web-dist/issue-review.js']=(root/'issue-review.js').read_bytes()
replacements['codex-cli.cjs']=(root/'codex-cli.cjs').read_bytes()
panel=(root/'project-panel.js').read_text(encoding='utf8')
assert panel.count("/*WORKSPACE_LAYOUT*/''")==1
panel=panel.replace("/*WORKSPACE_LAYOUT*/''",json.dumps((root/'workspace-studio.html').read_text(encoding='utf8'),ensure_ascii=False))
replacements['web-dist/project-panel.js']=panel.encode()

for adapter in ['index.cjs','chunk-2UW5RY7Z.js']:
    name='node_modules/@prompt-optimizer/core/dist/'+adapter
    replacements[name]=patch_adapter(original(name)).encode()
    (root/('patched-'+adapter)).write_bytes(replacements[name])
(root/'patched-main.js').write_text(main,encoding='utf8')
for name in replacements:
    parts=name.split('/');d=tree
    for part in parts[:-1]: d=d['files'][part]
    d['files'].setdefault(parts[-1],{})
body=bytearray()
def walk(d,p=''):
    for name,e in d['files'].items():
        q=p+'/'+name if p else name
        if 'files' in e: walk(e,q)
        elif q in replacements or 'offset' in e:
            data=replacements[q] if q in replacements else raw[8+n[1]+int(e['offset']):8+n[1]+int(e['offset'])+e['size']]
            e['offset']=str(len(body));e['size']=len(data)
            if q in replacements:
                bs=4*1024*1024;e['integrity']={'algorithm':'SHA256','hash':hashlib.sha256(data).hexdigest(),'blockSize':bs,'blocks':[hashlib.sha256(data[i:i+bs]).hexdigest() for i in range(0,len(data),bs)]}
            body.extend(data)
walk(tree)
encoded=json.dumps(tree,separators=(',',':'),ensure_ascii=False).encode();padding=(-len(encoded))%4
header=struct.pack('<II',4+len(encoded)+padding,len(encoded))+encoded+b'\0'*padding
output=root/'app.project-context.asar';output.write_bytes(struct.pack('<II',4,len(header))+header+body)
(root/'patched-preload.js').write_bytes(replacements['preload.js'])
print('Built:',output.name,'SHA256:',hashlib.sha256(output.read_bytes()).hexdigest())
