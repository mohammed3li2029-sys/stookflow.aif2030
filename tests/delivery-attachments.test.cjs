const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),app=fs.readFileSync(path.join(root,'js/app.js'),'utf8'),backend=fs.readFileSync(path.join(root,'js/supabase-init.js'),'utf8');
function extract(source,name){let start=source.indexOf('function '+name+'(');assert.ok(start>=0);if(source.slice(start-6,start)==='async ')start-=6;return source.slice(start,source.indexOf('\n}',start)+2);}
const attachment={name:'test.pdf',data:'https://private.test/file',size:'1 KB',type:'application/pdf'};
test('notice attachment save retries concurrent changes and preserves approval and fields',async()=>{
  let data={id:'DN-1',customer:'Original',approvedBy:{name:'Approver'},items:[{desc:'Steel',qty:1}]},updates=0;
  const supabase={from(table){assert.equal(table,'delivery_notices');let update,filters={};return {select(){return this;},update(value){update=value.data;return this;},eq(key,value){filters[key]=value;return this;},async maybeSingle(){assert.equal(filters.id,'DN-1');if(!update)return {data:{data:structuredClone(data)}};updates++;if(updates===1){data.customer='Concurrent edit';return {data:null};}assert.deepEqual(JSON.parse(filters.data),data);data=update;return {data:{data}};}};}};
  const context=vm.createContext({supabase,successfullyLoadedTables:new Set(['delivery_notices']),safeKey:String});vm.runInContext(extract(backend,'saveDeliveryNoticeAttachments'),context);
  const saved=await context.saveDeliveryNoticeAttachments('DN-1',[attachment]);
  assert.equal(updates,2);assert.equal(saved.customer,'Concurrent edit');assert.equal(saved.approvedBy.name,'Approver');assert.equal(saved.items[0].desc,'Steel');assert.equal(saved.attachments[0].name,'test.pdf');
});
test('notice attachment save reports database failure and rejects unloaded tables',async()=>{
  const failure=new Error('Denied');const context=vm.createContext({supabase:{from(){return {select(){return this;},eq(){return this;},async maybeSingle(){return {error:failure};}};}},successfullyLoadedTables:new Set(['delivery_notices']),safeKey:String});vm.runInContext(extract(backend,'saveDeliveryNoticeAttachments'),context);
  await assert.rejects(context.saveDeliveryNoticeAttachments('DN-1',[attachment]),/Denied/);
  context.successfullyLoadedTables.clear();await assert.rejects(context.saveDeliveryNoticeAttachments('DN-1',[attachment]),/not loaded/);
});
test('local attachments survive reload; failed local persistence rolls back',async()=>{
  const notice={id:'DN-1'},storage=new Map();const context=vm.createContext({window:{},canEditDeliveryNotice:()=>true,deliveryNotices:[notice],localStorage:{setItem:(key,value)=>storage.set(key,value)},canDeleteRecords:()=>true});vm.runInContext(extract(app,'persistDeliveryNoticeAttachments'),context);
  await context.persistDeliveryNoticeAttachments('DN-1',[attachment]);assert.equal(JSON.parse(storage.get('stockflow_delivery_notices'))[0].attachments[0].name,'test.pdf');
  context.localStorage.setItem=()=>{throw new Error('Quota full');};await assert.rejects(context.persistDeliveryNoticeAttachments('DN-1',[]),/Quota full/);assert.equal(notice.attachments[0].name,'test.pdf');
});
test('quote and notice capsules share animation code but keep upload and persistence separate',()=>{
  const configs=[],context=vm.createContext({document:{querySelectorAll:()=>[]},mountAttachmentCapsules:config=>configs.push(config),pendingQuoteAttachments:new Map(),pendingDeliveryAttachments:new Map(),persistQuoteAttachments(){},persistDeliveryNoticeAttachments(){}});
  vm.runInContext(extract(app,'mountQuoteFileCapsules')+'\n'+extract(app,'mountDeliveryFileCapsules'),context);
  context.mountQuoteFileCapsules();context.mountDeliveryFileCapsules();assert.equal(configs[0].folder,'quotes');assert.equal(configs[1].folder,'delivery-notices');assert.notEqual(configs[0].pendingStore,configs[1].pendingStore);assert.notEqual(configs[0].persist,configs[1].persist);
});
