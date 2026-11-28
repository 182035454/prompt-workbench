const {test}=require('node:test'),assert=require('node:assert/strict');
const {create}=require('./run-progress.js');
function fixture(){let time=0,tick,clears=0,view;const progress=create({now:()=>time,every:fn=>{tick=fn;return 1;},stop:()=>{clears++;},render:v=>{view=v;}});return {progress,get view(){return view;},advance(ms){time+=ms;tick();},get clears(){return clears;}};}
test('visible waiting timer follows real phases and stops on success',()=>{
 const f=fixture(),id=f.progress.begin('suggestion');assert.equal(f.view.state,'running');assert.equal(f.view.phase,'queued');
 f.progress.update(id,'review','正在逐条核对最新记录');f.advance(65000);assert.equal(f.view.elapsed,65);assert.equal(f.view.phaseElapsed,65);assert.equal(f.view.phase,'review');
 f.progress.update(id,'research','正在查资料');assert.equal(f.view.phaseElapsed,0);assert.equal(f.view.elapsed,65);
 f.progress.finish(id,'success','草稿已准备好');assert.equal(f.view.state,'success');assert.equal(f.clears,1);f.advance(1000);assert.equal(f.view.elapsed,65);
});
test('failure stops spinning; old callbacks cannot change a newer run',()=>{
 const f=fixture(),old=f.progress.begin('suggestion');f.progress.cancelSuggestion();assert.equal(f.view.state,'cancelled');
 const current=f.progress.begin('full');f.progress.finish(old,'success','过期结果');assert.equal(f.view.state,'running');f.progress.cancelSuggestion();assert.equal(f.view.state,'running');
 f.progress.finish(current,'error','网络失败');assert.equal(f.view.state,'error');assert.equal(f.view.detail,'网络失败');
});
test('validation errors before a request starts do not create or crash a running indicator',()=>{
 const f=fixture();f.progress.update(undefined,'sync','manual read');f.progress.finish(undefined,'error','missing model');assert.equal(f.view,undefined);
});
test('receiving new content clears long-wait warning without resetting total elapsed time',()=>{
 const f=fixture(),id=f.progress.begin('full');f.progress.update(id,'generate','等待返回');f.advance(50000);assert.equal(f.view.quietElapsed,50);
 f.progress.update(id,'generate','已收到 100 字');assert.equal(f.view.quietElapsed,0);assert.equal(f.view.elapsed,50);assert.equal(f.view.phaseElapsed,50);
});
