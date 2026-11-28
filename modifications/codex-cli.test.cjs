const {test}=require('node:test');const assert=require('node:assert/strict');
const {createEventCollector,buildArgs,cleanEnv,validateRequest}=require('./codex-cli.cjs');
test('official login launcher uses literal executable paths and no logout or credentials',async()=>{
 const {loginScript}=require('./codex-cli.cjs');assert.equal(loginScript("C:\\O'Brien\\codex.exe"),"& 'C:\\O''Brien\\codex.exe' login");
 const vm=require('node:vm'),fs=require('node:fs');let command;
 const box={module:{exports:{}},process,Buffer,setTimeout,clearTimeout,require:name=>name==='node:fs'?{existsSync:()=>true}:name==='node:child_process'?{execFile:(exe,args,opts,cb)=>{command={exe,args,opts};cb(null);}}:require(name)};
 vm.runInNewContext(fs.readFileSync(require.resolve('./codex-cli.cjs'),'utf8'),box);const result=await box.module.exports.openLogin();
 assert.match(result.message,/已启动/);assert.equal(command.opts.windowsHide,true);const script=Buffer.from(command.args.at(-1),'base64').toString('utf16le');assert.match(script,/Start-Process/);assert.match(script,/-WindowStyle Normal/);assert.doesNotMatch(script,/logout|auth\.json|token|api.key/i);
 const encoded=script.match(/'-EncodedCommand','([^']+)'/)[1];const inner=Buffer.from(encoded,'base64').toString('utf16le');assert.match(inner,/codex\.exe' login$/);
});
test('CLI collects final output and actual usage, not reasoning or transient transport errors',()=>{
 const c=createEventCollector();
 for(const e of [{type:'error',message:'Reconnecting...'}, {type:'item.completed',item:{type:'reasoning',text:'private'}},{type:'item.completed',item:{type:'agent_message',text:'草稿'}},{type:'turn.completed',usage:{input_tokens:120,cached_input_tokens:100,output_tokens:30,reasoning_output_tokens:5}}])c.push(e);
 assert.deepEqual(c.finish(),{text:'草稿',usage:{input_tokens:120,output_tokens:30,total_tokens:150,input_tokens_details:{cached_tokens:100},output_tokens_details:{reasoning_tokens:5}}});
});
test('CLI failure and missing completed event never masquerade as success',()=>{
 const c=createEventCollector();c.push({type:'turn.failed',error:{message:'quota exceeded'}});assert.throws(()=>c.finish(),/quota/);
 const d=createEventCollector();d.push({type:'item.completed',item:{type:'agent_message',text:'unfinished'}});assert.throws(()=>d.finish(),/完成/);
});
test('subscription invocation is ephemeral, read only, isolated, and never resumes source chat',()=>{
 const a=buildArgs('gpt-6.1-sol','C:\\Worker');assert.ok(a.includes('--ephemeral'));assert.ok(a.includes('read-only'));assert.ok(a.includes('--ignore-user-config'));assert.ok(a.includes('C:\\Worker'));assert.equal(a.at(-1),'-');assert.ok(!a.includes('resume'));assert.ok(!a.includes('--dangerously-bypass-approvals-and-sandbox'));
 const env=cleanEnv({PATH:'x',OPENAI_API_KEY:'secret',CODEX_API_KEY:'secret',OPENAI_BASE_URL:'https://other',CODEX_HOME:'home'});assert.equal(env.OPENAI_API_KEY,undefined);assert.equal(env.CODEX_API_KEY,undefined);assert.equal(env.OPENAI_BASE_URL,undefined);assert.equal(env.CODEX_HOME,'home');
});
test('no shell interpolation or unbounded request accepted',()=>{
 assert.throws(()=>validateRequest({model:'x --evil',messages:[]}),/模型|请求/);
 assert.throws(()=>validateRequest({model:'m',messages:[{role:'user',content:'x'.repeat(300001)}]}),/过长/);
 assert.ok(validateRequest({model:'gpt-6.1-sol',messages:[{role:'user',content:'穿模问题没解决啊'}]}));
});

test('duplicate requests and cancellation are handled while login is still being checked',async()=>{
 const vm=require('node:vm'),fs=require('node:fs');let loginCallback,spawned=false;
 const box={module:{exports:{}},process,Buffer,setTimeout,clearTimeout,require:name=>name==='node:fs'?{existsSync:()=>true,readFileSync:()=>{throw Error('no cache');}}:name==='node:child_process'?{execFile:(_exe,_args,_opts,cb)=>{loginCallback=cb;},spawn:()=>{spawned=true;throw Error('unexpected spawn');}}:require(name)};
 vm.runInNewContext(fs.readFileSync(require.resolve('./codex-cli.cjs'),'utf8'),box);
 const cli=box.module.exports,request={model:'gpt-6.1-sol',messages:[{role:'user',content:'核对问题'}]};
 const running=cli.generate(request,7);await assert.rejects(cli.generate(request,7),/上一条/);
 assert.equal(cli.cancel(7),true);const cancelled=assert.rejects(running,/取消/);
 loginCallback(null,'Logged in using ChatGPT','');await cancelled;
 assert.equal(spawned,false);assert.equal(cli.cancel(7),false);
});

function fakeCli({authOutput='Logged in using ChatGPT',events,exitCode=0,stderr='',models}={}){
 const vm=require('node:vm'),fs=require('node:fs'),{EventEmitter}=require('node:events'),{PassThrough}=require('node:stream');
 const calls={status:0,spawn:[]};
 const spawn=(exe,args)=>{calls.spawn.push(args);const child=new EventEmitter();child.stdout=new PassThrough();child.stderr=new PassThrough();child.stdin=new PassThrough();child.kill=()=>{};
  setImmediate(()=>{for(const e of (typeof events==='function'?events():events))child.stdout.write(JSON.stringify(e)+'\n');if(stderr)child.stderr.write(stderr);child.stdout.end();setImmediate(()=>child.emit('close',exitCode));});return child;};
 const box={module:{exports:{}},process,Buffer,setTimeout,clearTimeout,require:name=>name==='node:fs'?{existsSync:()=>true,mkdirSync(){},readFileSync:()=>{if(!models)throw Error('no cache');return JSON.stringify({models});}}:name==='node:child_process'?{execFile:(_e,args,_o,cb)=>{calls.status++;cb(null,authOutput,'');},spawn}:require(name)};
 vm.runInNewContext(fs.readFileSync(require.resolve('./codex-cli.cjs'),'utf8'),box);return {cli:box.module.exports,calls};
}
const done=[{type:'item.completed',item:{type:'agent_message',text:'草稿'}},{type:'turn.completed',usage:{input_tokens:1,output_tokens:1}}];
test('login status is checked once per minute instead of before every request, and re-checked after an auth failure',async()=>{
 const ok=fakeCli({events:done}),request={model:'gpt-6.1-sol',messages:[{role:'user',content:'核对'}]};
 await ok.cli.generate(request,1);await ok.cli.generate(request,1);assert.equal(ok.calls.status,1);assert.equal(ok.calls.spawn.length,2);
 const expired=fakeCli({events:[{type:'turn.failed',error:{message:'401 unauthorized'}}],exitCode:1});
 await assert.rejects(expired.cli.generate(request,1),/登录已失效/);await assert.rejects(expired.cli.generate(request,1),/登录已失效/);assert.equal(expired.calls.status,2);
});
test('reasoning effort is limited to low, medium and high and reaches the CLI config',async()=>{
 assert.throws(()=>validateRequest({model:'m',effort:'max',messages:[{role:'user',content:'x'}]}),/推理强度/);
 assert.ok(buildArgs('m','C:\W').includes('model_reasoning_effort="medium"'));assert.ok(buildArgs('m','C:\W','low').includes('model_reasoning_effort="low"'));assert.ok(buildArgs('m','C:\W','max').includes('model_reasoning_effort="medium"'));
 const {cli,calls}=fakeCli({events:done});await cli.generate({model:'gpt-6.1-sol',effort:'high',messages:[{role:'user',content:'x'}]},2);assert.ok(calls.spawn[0].includes('model_reasoning_effort="high"'));
});
test('model list carries each model’s supported and default reasoning effort',async()=>{
 const {cli}=fakeCli({models:[{slug:'gpt-6.1-sol',display_name:'Sol',visibility:'list',default_reasoning_level:'low',supported_reasoning_levels:[{effort:'low'},{effort:'medium'},{effort:'xhigh'}]},{slug:'hidden',visibility:'hide'}]});
 const info=await cli.status();assert.equal(info.authenticated,true);assert.deepEqual(JSON.parse(JSON.stringify(info.models)),[{id:'gpt-6.1-sol',name:'Sol',efforts:['low','medium'],defaultEffort:'low'}]);
});
