const {test}=require('node:test');
const assert=require('node:assert/strict');
const {normalizeUsage,formatUsage,generate}=require('./codex-personalizer.js');
test('normalizes actual chat and responses usage without counting cached/reasoning twice',()=>{
 assert.deepEqual(normalizeUsage({usage:{prompt_tokens:100,completion_tokens:30,total_tokens:130,prompt_tokens_details:{cached_tokens:50},completion_tokens_details:{reasoning_tokens:20}}}),{input:100,output:30,total:130,cached:50,reasoning:20});
 assert.deepEqual(normalizeUsage({usage:{input_tokens:10,output_tokens:5,input_tokens_details:{cached_tokens:0}}}),{input:10,output:5,total:15,cached:0,reasoning:null});
});
test('missing data stays unknown; zero is a real value',()=>{
 assert.equal(normalizeUsage(),null);assert.equal(normalizeUsage({usage:{input_tokens:-1,output_tokens:'5'}}),null);
 assert.match(formatUsage(null),/未返回/);assert.match(formatUsage(undefined),/未记录/);
 assert.match(formatUsage(normalizeUsage({usage:{prompt_tokens:0,completion_tokens:0,total_tokens:0}})),/输入 0.*输出 0.*合计 0/);
 assert.deepEqual(normalizeUsage({tokens:42}),{input:null,output:null,total:42,cached:null,reasoning:null});
});
test('generation asks for usage once and receives final metadata alongside streamed text',async()=>{
 let count=0,usage;
 const api={sendMessageStream:async(m,k,cb,options)=>{count++;assert.equal(options.includeUsage,true);cb.onContent('具体提示词');cb.onFinish({usage:{prompt_tokens:10,completion_tokens:2,total_tokens:12}});}};
 const text=await generate(api,'m',{goal:'继续',conversation:'项目资料'},()=>{},u=>{usage=u;});
 assert.equal(text,'具体提示词');assert.equal(count,1);assert.equal(usage.total,12);
});
