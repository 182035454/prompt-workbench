// 分享版只允许一个实例：再次启动时把已有窗口切到前面，而不是打开一个读不到本地存储的空白窗口。
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'package_share.py'),'utf8');
const bootstrap=source.match(/BOOTSTRAP="""([\s\S]*?)"""/)[1];

function run(gotLock){
 const calls=[],handlers={},win={minimized:true,isMinimized(){return this.minimized;},restore(){calls.push('restore');this.minimized=false;},show(){calls.push('show');},focus(){calls.push('focus');}};
 const app={setName(){},setPath(k,v){calls.push('setPath:'+k);},getPath:()=>'C:\\AppData',setAppUserModelId(){},requestSingleInstanceLock(){calls.push('lock');return gotLock;},on(e,fn){handlers[e]=fn;}};
 const electron={app,BrowserWindow:{getAllWindows:()=>[win]}};
 let exited=null;
 vm.runInNewContext(bootstrap,{require:n=>n==='electron'?electron:require(n),process:{exit:code=>{exited=code;calls.push('exit');}}});
 return {calls,handlers,exited};
}
test('the first launch takes the lock after moving user data, so the lock lives in the PromptWorkbench profile',()=>{
 const {calls,exited}=run(true);assert.equal(exited,null);assert.ok(calls.indexOf('setPath:userData')<calls.indexOf('lock'));
});
test('a second launch exits at once instead of opening an empty workbench',()=>{
 const {exited}=run(false);assert.equal(exited,0);
});
test('the running instance restores and focuses its window when launched again',()=>{
 const {calls,handlers}=run(true);handlers['second-instance']();assert.deepEqual(calls.slice(-3),['restore','show','focus']);
});
