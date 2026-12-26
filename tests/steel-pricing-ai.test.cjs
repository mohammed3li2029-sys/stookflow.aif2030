const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../js/steel-pricing-ai.js'),'utf8');
const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function response(overrides={}){
  return {candidates:[{content:{parts:[{text:JSON.stringify({currency:'SAR',unit:'tonne',vatIncluded:false,prices:[{thickness:'5.80',price:2801.5,date},{thickness:'6.80',price:2902,date}],...overrides})}]},groundingMetadata:{groundingChunks:[{web:{uri:'https://supplier.example/steel',title:'Supplier'}}],groundingSupports:[{groundingChunkIndices:[0]}]}}]};
}
function setup(payload=response(),options={}){
  let calls=0,request;
  const cache=new Map();
  const context={window:{AI_CONFIG:{proxyUrl:'https://backend.example/ai',model:'configured-model'},STOCKFLOW_SUPABASE_CONFIG:{anonKey:'public-key'}},URL,Intl,Date,AbortController,setTimeout,clearTimeout,sessionStorage:{getItem:key=>cache.get(key),setItem:(key,value)=>cache.set(key,value)},fetch:async(url,init)=>{calls++;request={url,...init};if(options.fail&&calls===1)return {ok:false,status:429,json:async()=>options.errorPayload||{}};return {ok:true,json:async()=>payload};}};
  vm.runInNewContext(code,context);
  return {service:context.window.StockFlowSteelPricing,cache,calls:()=>calls,request:()=>request};
}
test('uses configured AI with search and shares one daily request for both thicknesses',async()=>{
  const fixture=setup();
  const [a,b]=await Promise.all([fixture.service.suggest(),fixture.service.suggest()]);
  assert.equal(fixture.calls(),1);assert.equal(a,b);assert.equal(a.prices[0].price,2801.5);
  const request=fixture.request(),body=JSON.parse(request.body);
  assert.equal(request.headers.apikey,'public-key');assert.match(request.url,/configured-model/);
  assert.deepEqual(body.tools,[{google_search:{}}]);assert.match(body.contents[0].parts[0].text,/5.80 mm and 6.80 mm/);
  await fixture.service.suggest();assert.equal(fixture.calls(),1);
  await fixture.service.suggest({refresh:true});assert.equal(fixture.calls(),2);
});
test('does not display prices without grounded sources',async()=>{
  const payload=response();delete payload.candidates[0].groundingMetadata;
  const result=await setup(payload).service.suggest();assert.ok(result.prices.every(item=>item.price===null));
});
test('rejects stale prices, VAT-inclusive prices and incorrect currency or units',async()=>{
  for(const override of [{currency:'USD'},{unit:'kg'},{vatIncluded:true},{prices:[{thickness:'5.80',price:2800,date:'2020-01-01'}]}]){
    const result=await setup(response(override)).service.suggest();assert.ok(result.prices.every(item=>item.price===null));
  }
});
test('each thickness must have its own valid numeric price',async()=>{
  const result=await setup(response({prices:[{thickness:'5.80',price:'2800',date},{thickness:'6.80',price:2900,date}]})).service.suggest();
  assert.equal(result.prices[0].price,null);assert.equal(result.prices[1].price,2900);
});
test('unsafe source links cannot support a price',async()=>{
  const payload=response();payload.candidates[0].groundingMetadata.groundingChunks[0].web.uri='javascript:alert(1)';
  const result=await setup(payload).service.suggest();assert.equal(result.sources.length,0);assert.ok(result.prices.every(item=>item.price===null));
});
test('a failed request is retryable and does not populate the cache',async()=>{
  const fixture=setup(response(),{fail:true});
  await assert.rejects(fixture.service.suggest(),/AI_QUOTA_LIMIT/);assert.equal(fixture.cache.size,0);
  assert.equal((await fixture.service.suggest()).prices[0].price,2801.5);
});
test('distinguishes search quotas, daily quotas and temporary proxy limits',async()=>{
  const cases=[
    [{message:'Quota exceeded',details:[{violations:[{quotaMetric:'google_search_requests',quotaId:'RequestsPerDay'}]}]},'AI_SEARCH_QUOTA'],
    [{message:'Quota exceeded',details:[{violations:[{quotaMetric:'generate_content',quotaId:'RequestsPerDay'}]}]},'AI_DAILY_QUOTA'],
    [{message:'Quota exceeded',details:[{violations:[{quotaId:'RequestsPerMinute'}]}]},'AI_RATE_LIMIT'],
    [{message:'Too many requests. Try again in a minute.'},'AI_RATE_LIMIT']
  ];
  for(const [error,expected] of cases){
    const fixture=setup(response(),{fail:true,errorPayload:{error}});
    await assert.rejects(fixture.service.suggest(),new RegExp(expected));
  }
});
