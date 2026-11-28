const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
test('community updater never downloads upstream binaries over this distribution',async()=>{
 const handlers={};require('./share-updater.cjs')({handle:(n,fn)=>handlers[n]=fn},'1.0.0');
 const check=await handlers['updater-check-all-versions']();assert.equal(check.data.stable.hasUpdate,false);assert.equal(check.data.updateDelivery.mode,'manual-release');
 for(const action of ['updater-start-download','updater-install-update','updater-download-specific-version']){const result=await handlers[action]();assert.equal(result.success,false);assert.match(result.error,/分享版/);}
});
test('share build uses bundled Codex without npm on another user profile',async()=>{
 let invoked;const bundled=path.join('C:\\Share','codex','codex.exe');
 const box={module:{exports:{}},Buffer,setTimeout,clearTimeout,process:{env:{APPDATA:'C:\\Other\\AppData',SystemRoot:'C:\\Windows'},arch:'x64',resourcesPath:'C:\\Share'},require:n=>n==='node:fs'?{existsSync:p=>p===bundled}:n==='node:child_process'?{execFile:(exe,args,opts,cb)=>{invoked={exe,args};cb(null);}}:require(n)};
 vm.runInNewContext(fs.readFileSync('codex-cli.cjs','utf8'),box);await box.module.exports.openLogin();
 const outer=Buffer.from(invoked.args.at(-1),'base64').toString('utf16le');const inner=Buffer.from(outer.match(/'-EncodedCommand','([^']+)'/)[1],'base64').toString('utf16le');assert.ok(inner.includes(bundled));
});
test('share build reads chats with bundled Python instead of a user-specific installation',async()=>{
 const handlers={};let invoked;const resources='C:\\Share\\resources',bundled=path.join(resources,'python','python.exe');
 const box={module:{exports:{}},process:{env:{LOCALAPPDATA:'C:\\Other'},resourcesPath:resources},require:n=>n==='node:fs'?{existsSync:p=>p===bundled}:n==='node:child_process'?{execFile:(exe,args,opts,cb)=>{invoked=exe;cb(null,JSON.stringify({ok:true,data:[]}));}}:n==='./codex-cli.cjs'?{cancelAll(){}}:require(n)};
 vm.runInNewContext(fs.readFileSync('codex-bridge.cjs','utf8'),box);box.module.exports.register({handle:(n,fn)=>handlers[n]=fn},{getAppPath:()=>path.join(resources,'app.asar')});
 await handlers['project-context-codex']({senderFrame:{url:'file:///C:/Share/resources/app.asar/web-dist/index.html'}},'list');assert.equal(invoked,bundled);
});
