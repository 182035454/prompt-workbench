"""Build a clean, self-contained Windows distribution from an explicit runtime allowlist."""
import argparse,hashlib,json,pathlib,shutil,struct,zipfile
ROOT=pathlib.Path(__file__).resolve().parent
VERSION='1.1.1'
# Names that differ between the Chinese and the English edition. Both share one AppId and one profile
# folder: it is the same program, only the default interface language and the bundled docs differ.
EDITIONS={
 'zh':{'product':'提示词工作台','title':'提示词工作台 · 分享版','stage':'PromptWorkbench','manifest':'文件校验.json','source':'对应源码.zip','readme':'使用前请读.txt',
       'updater':'这是提示词工作台分享版，请使用分享者提供的新安装包更新。'},
 'en':{'product':'Prompt Workbench','title':'Prompt Workbench · Community Edition','stage':'PromptWorkbench-en','manifest':'file-checksums.json','source':'Corresponding Source.zip','readme':'Read Me First.txt',
       'updater':'This is the Prompt Workbench community edition. Update it with a new installer from the person who shared it.'},
}

# Prepended to main.js. Only one instance may own the profile: a second launch (double-clicking the
# shortcut again) would otherwise open a window that cannot reach the locked local storage and shows an
# empty workbench. The second launch now just brings the existing window to the front.
BOOTSTRAP="""// Community distribution: initialize isolated storage before the logger.
const shareApp=require('electron').app;
shareApp.setName('PromptWorkbench');
shareApp.setPath('userData',require('node:path').join(shareApp.getPath('appData'),'PromptWorkbench'));
shareApp.setAppUserModelId('local.promptworkbench.desktop');
if(!shareApp.requestSingleInstanceLock())process.exit(0);
shareApp.on('second-instance',()=>{const w=require('electron').BrowserWindow.getAllWindows()[0];if(w){if(w.isMinimized())w.restore();w.show();w.focus();}});
"""

def repack(source,destination,replacements,lang='zh'):
    edition=EDITIONS[lang]
    raw=source.read_bytes();n=struct.unpack('<4I',raw[:16]);tree=json.loads(raw[16:16+n[3]])
    def entry(name):
        e=tree
        for part in name.split('/'): e=e['files'][part]
        return e
    def read(name):
        e=entry(name);return raw[8+n[1]+int(e['offset']):8+n[1]+int(e['offset'])+e['size']]
    package=json.loads(read('package.json'));package.update(name='prompt-workbench',productName=edition['product'],version=VERSION,description='Community modification of Prompt Optimizer with Codex project context')
    replacements['package.json']=json.dumps(package,ensure_ascii=False,indent=2).encode()
    main=read('main.js').decode()
    main=BOOTSTRAP+main
    assert main.count('  setupUpdateHandlers();')==1
    main=main.replace('  setupUpdateHandlers();',"  require('./share-updater.cjs')(ipcMain,app.getVersion());")
    marker='  const handlePageZoomAction = '
    assert main.count(marker)==1
    main=main.replace(marker,"  mainWindow.setTitle('"+edition['title']+" "+VERSION+"');\n  mainWindow.on('page-title-updated',event=>event.preventDefault());\n"+marker)
    replacements['main.js']=main.encode()
    replacements['web-dist/index.html']=read('web-dist/index.html').replace('提示词优化器'.encode(),edition['title'].encode())
    panel=read('web-dist/project-panel.js').decode().replace("profiles:[]}, storageError", "profiles:[],autoSuggest:false}, storageError")
    # 英文版只改默认界面语言；用户随时可以在设置里切换，选择保存在自己的档案里。
    assert panel.count("const DEFAULT_LANG = 'zh';")==1 and panel.count("profiles:[],autoSuggest:false}, storageError")==1
    panel=panel.replace("const DEFAULT_LANG = 'zh';","const DEFAULT_LANG = '"+lang+"';")
    replacements['web-dist/project-panel.js']=panel.encode()
    for name in replacements:
        parts=name.split('/');d=tree
        for part in parts[:-1]: d=d['files'].setdefault(part,{'files':{}})
        d['files'].setdefault(parts[-1],{})
    body=bytearray()
    def walk(d,p=''):
        for name,e in d['files'].items():
            q=f'{p}/{name}' if p else name
            if 'files' in e:walk(e,q)
            elif 'offset' in e or q in replacements:
                data=replacements.get(q)
                if data is None:data=read(q)
                e['offset']=str(len(body));e['size']=len(data)
                bs=4*1024*1024;e['integrity']={'algorithm':'SHA256','hash':hashlib.sha256(data).hexdigest(),'blockSize':bs,'blocks':[hashlib.sha256(data[i:i+bs]).hexdigest() for i in range(0,len(data),bs)]}
                body.extend(data)
    walk(tree)
    encoded=json.dumps(tree,separators=(',',':'),ensure_ascii=False).encode();padding=(-len(encoded))%4
    header=struct.pack('<II',4+len(encoded)+padding,len(encoded))+encoded+b'\0'*padding
    destination.write_bytes(struct.pack('<II',4,len(header))+header+body)

def main():
    parser=argparse.ArgumentParser()
    # --installed: the official v2.11.9 runtime, or an existing Prompt Workbench installation (verified against its 文件校验.json).
    parser.add_argument('--installed',required=True,type=pathlib.Path)
    # --codex-package: the npm package folder that contains vendor/, or a folder that directly contains codex.exe, LICENSE and NOTICE.
    parser.add_argument('--codex-package',required=True,type=pathlib.Path)
    # --python-dir: an already extracted embeddable Python 3.14.10, instead of release-tools/python-3.14.10-embed-amd64.zip.
    parser.add_argument('--python-dir',type=pathlib.Path)
    # --lang en: English edition (English interface by default, English installer names and docs).
    parser.add_argument('--lang',choices=sorted(EDITIONS),default='zh')
    args=parser.parse_args()
    edition=EDITIONS[args.lang]
    stage=ROOT/'release-build'/edition['stage']
    if stage.exists():shutil.rmtree(stage)
    stage.mkdir(parents=True)
    upstream=ROOT/'release-tools'/'upstream-v2.11.9.zip'
    if not upstream.exists():upstream=ROOT.parent/'upstream-v2.11.9.zip'
    # Reusing an installation is allowed only when every reused file still matches the manifest written at its build.
    manifest_path=next((args.installed/e['manifest'] for e in EDITIONS.values() if (args.installed/e['manifest']).exists()),args.installed/edition['manifest'])
    expected=json.loads(manifest_path.read_text(encoding='utf8')) if manifest_path.exists() else {}
    def verified(src,key):
        if expected and key in expected and hashlib.sha256(src.read_bytes()).hexdigest()!=expected[key]['sha256']:raise SystemExit('文件与安装时的校验值不一致，停止打包：'+key)
        return src
    # Never copy the whole installed directory: logs, updater config and previous archives are excluded.
    runtime=['chrome_100_percent.pak','chrome_200_percent.pak','d3dcompiler_47.dll','dxcompiler.dll','dxil.dll','ffmpeg.dll','icudtl.dat','libEGL.dll','libGLESv2.dll','LICENSE.electron.txt','LICENSES.chromium.html','resources.pak','snapshot_blob.bin','v8_context_snapshot.bin','vk_swiftshader_icd.json','vk_swiftshader.dll','vulkan-1.dll']
    for name in runtime:shutil.copy2(verified(args.installed/name,name),stage/name)
    exe=next((args.installed/n for n in ('PromptOptimizer.exe','PromptWorkbench.exe') if (args.installed/n).exists()),None)
    if exe is None:raise SystemExit('找不到 PromptOptimizer.exe 或 PromptWorkbench.exe')
    shutil.copy2(verified(exe,'PromptWorkbench.exe'),stage/'PromptWorkbench.exe')
    for src in sorted((args.installed/'locales').glob('*')):verified(src,'locales/'+src.name)
    shutil.copytree(args.installed/'locales',stage/'locales',dirs_exist_ok=True)
    res=stage/'resources';res.mkdir(exist_ok=True)
    with zipfile.ZipFile(upstream) as z:icon=z.read('prompt-optimizer-2.11.9/packages/desktop/icons/app-icon.ico')
    updater=(ROOT/'share-updater.cjs').read_text(encoding='utf8')
    assert updater.count(EDITIONS['zh']['updater'])==1
    updater=updater.replace(EDITIONS['zh']['updater'],edition['updater'])
    repack(ROOT/'app.project-context.asar',res/'app.asar',{'share-updater.cjs':updater.encode(),'icons/app-icon.ico':icon},args.lang)
    helpers=res/'project-context-tools';helpers.mkdir(exist_ok=True)
    for name in ['codex-reader.py','research_reader.py']:shutil.copy2(ROOT/name,helpers/name)
    if args.python_dir:
        for src in sorted(args.python_dir.rglob('*')):
            if src.is_file():verified(src,'resources/python/'+src.relative_to(args.python_dir).as_posix())
        shutil.copytree(args.python_dir,res/'python',dirs_exist_ok=True,ignore=shutil.ignore_patterns('__pycache__'))
    else:
        with zipfile.ZipFile(ROOT/'release-tools'/'python-3.14.10-embed-amd64.zip') as z:z.extractall(res/'python')
    # Codex is used only for text requests and login. No shell, voice or code-mode helpers are enabled.
    codex=res/'codex';codex.mkdir(exist_ok=True)
    native=args.codex_package/'vendor'/'x86_64-pc-windows-msvc'/'bin'/'codex.exe'
    if not native.exists():native=args.codex_package/'codex.exe'
    shutil.copy2(verified(native,'resources/codex/codex.exe'),codex/'codex.exe')
    for name in ['LICENSE','NOTICE']:
        src=ROOT/'release-tools'/('codex-'+name)
        if not src.exists():src=verified(args.codex_package/name,'resources/codex/'+name)
        shutil.copy2(src,codex/name)
    with zipfile.ZipFile(upstream) as z:(stage/'LICENSE-AGPL-3.0.txt').write_bytes(z.read('prompt-optimizer-2.11.9/LICENSE'))
    shutil.copy2(ROOT/'share-docs'/edition['readme'],stage/edition['readme'])
    notices=(ROOT/'share-docs'/'THIRD-PARTY-NOTICES.txt').read_bytes().replace(EDITIONS['zh']['source'].encode(),edition['source'].encode())
    (stage/'THIRD-PARTY-NOTICES.txt').write_bytes(notices)
    # Corresponding source is installed alongside the application, so one installer is sufficient to share.
    sourcefiles=['build.py','token_patch.py','package_share.py','share-installer.iss','share-updater.cjs','project-context.cjs','i18n.js','project-panel.js','workspace-studio.html','codex-cli.cjs','codex-bridge.cjs','codex-reader.py','research_reader.py','codex-personalizer.js','issue-review.js','context-bundle.js','research-assistant.js','run-progress.js']
    sourcefiles+=sorted(p.name for p in ROOT.glob('*.test.cjs'))
    sourcefiles+=sorted(p.name for p in ROOT.glob('test_*.py'))
    originals=['main.js','preload.js','package.json','web-dist/index.html','node_modules/@prompt-optimizer/core/dist/index.cjs','node_modules/@prompt-optimizer/core/dist/chunk-2UW5RY7Z.js']
    with zipfile.ZipFile(stage/edition['source'],'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        z.write(upstream,'upstream-v2.11.9.zip')
        for name in sourcefiles:z.write(ROOT/name,'modifications/'+name)
        for name in originals:z.write(ROOT/'original'/name,'modifications/original/'+name)
        for p in (ROOT/'share-docs').iterdir():z.write(p,'modifications/share-docs/'+p.name)
        z.write(ROOT/'share-docs'/'BUILD.md','BUILD.md')
        z.write(stage/'LICENSE-AGPL-3.0.txt','LICENSE')
    manifest={str(p.relative_to(stage)).replace('\\','/'):{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted(stage.rglob('*')) if p.is_file() and p.name!=edition['manifest']}
    (stage/edition['manifest']).write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
    print('Staged:',stage,'files:',len(manifest),'bytes:',sum(x['bytes'] for x in manifest.values()))
if __name__=='__main__':main()
