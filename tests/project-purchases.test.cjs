const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
function fixture(){
  const fields={},messages=[],routes=[];
  const field=id=>fields[id]||(fields[id]={value:'',textContent:'',innerHTML:'',style:{},classList:{add(){},remove(){}},addEventListener(type,fn){this[type]=fn;}});
  const projects=[{id:'A',contractNo:'CON-A',client:'Client A',clientAr:'العميل أ',poRefs:[{id:'OLD-A',supplier:'Legacy',value:50}]},{id:'B',contractNo:'CON-B',client:'Client B',poRefs:[]}];
  const ctx={projects,purchaseOrders:[],inventoryData:[],lang:'en',STR:{en:{modal:{cancel:'Cancel'},projects:{}}},ICONS:{eye:'',edit:'',trash:'',purchase:''},
    escapeHtml:value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
    document:{getElementById:field},canAccessPage:()=>true,showToast:msg=>messages.push(msg),
    poStatusCfg:status=>({cls:'pill-'+status,en:status,ar:status}),
    projectIndexForRef:ref=>typeof ref==='number'?ref:projects.findIndex(p=>p.id===ref),
    poCurrentUserSnapshot:()=>({name:'Creator',signature:'signature.png'}),nextPOId:()=> 'PO-TEST',
    saveAllData(){},showSuccessCheck:(_msg,callback)=>callback(),navigate:page=>routes.push(page)};
  vm.createContext(ctx);
  vm.runInContext(src.slice(src.indexOf('function purchaseProjectCaption('),src.indexOf('function renderProjTeamTab(')),ctx);
  vm.runInContext(src.slice(src.indexOf('let poLines = []'),src.indexOf('/* ── View PO Document ── */')),ctx);
  vm.runInContext('renderPoLines=()=>{};updatePOTotals=()=>{};',ctx);
  const refresh=[];ctx.refreshProjectPurchases=id=>refresh.push(id);
  return {ctx,fields,field,messages,routes,refresh,setLines(){vm.runInContext("poLines=[{name:'Steel',sku:'STEEL',qty:2,unit:'ton',price:100}];",ctx);},save(){field('poSave').click();}};
}
test('project purchase uses the shared form and one canonical purchase record',()=>{
  const f=fixture();f.ctx.openPOModal(null,'A');f.setLines();f.save();
  const po=f.ctx.purchaseOrders[0];assert.equal(po.projectId,'A');assert.equal(po.projectContractNo,'CON-A');assert.equal(po.projectClient,'Client A');
  assert.equal(po.grandTotal,230);assert.equal(po.status,'pending');assert.equal(po.preparedBy.name,'Creator');
  assert.equal(f.ctx.projects[0].poRefs.length,1);assert.equal(f.ctx.purchaseOrders.length,1);assert.deepEqual(f.routes,[]);
  assert.ok(f.refresh.includes('A'));
  assert.match(f.ctx.renderProjPurchasesTab(f.ctx.projects[0],0,{}),/PO-TEST/);
  assert.doesNotMatch(f.ctx.renderProjPurchasesTab(f.ctx.projects[1],1,{}),/PO-TEST/);
  assert.match(f.ctx.renderProjPurchasesTab(f.ctx.projects[0],0,{}),/OLD-A/);
  assert.match(f.ctx.purchaseProjectCaption(po),/CON-A — Client A/);
});
test('edit keeps project and receipt metadata when realtime changes the array order',()=>{
  const f=fixture();f.ctx.openPOModal(null,'A');f.setLines();f.save();
  Object.assign(f.ctx.purchaseOrders[0],{status:'received',receivedBy:{name:'Receiver'},receivedAt:'2026-12-19T10:00:00Z',stockApplied:true});
  f.ctx.openPOModal(0);f.setLines();f.ctx.purchaseOrders.unshift({id:'OTHER',supplier:'Other'});f.ctx.projects.reverse();
  f.field('poNotes').value='Updated';f.save();
  const po=f.ctx.purchaseOrders.find(p=>p.id==='PO-TEST');assert.equal(po.notes,'Updated');assert.equal(po.projectId,'A');
  assert.equal(po.status,'received');assert.equal(po.receivedBy.name,'Receiver');assert.equal(po.stockApplied,true);
  assert.equal(f.ctx.purchaseOrders[0].id,'OTHER');assert.equal(f.ctx.purchaseOrders[0].notes,undefined);
});
test('cancelled project context does not leak into a standalone purchase',()=>{
  const f=fixture();f.ctx.openPOModal(null,'A');f.ctx.closePOModal();f.ctx.openPOModal(null);f.setLines();f.save();
  assert.equal(f.ctx.purchaseOrders[0].projectId,undefined);assert.equal(f.field('poProjectContext').innerHTML,'');assert.deepEqual(f.routes,['purchasing']);
});
test('deleted projects, deleted orders, and missing purchasing permission cannot create another order',()=>{
  const f=fixture();f.ctx.openPOModal(null,'A');f.setLines();f.ctx.projects.splice(0,1);f.save();assert.equal(f.ctx.purchaseOrders.length,0);
  f.ctx.openPOModal(null,'B');f.setLines();f.save();f.ctx.openPOModal(0);f.ctx.purchaseOrders.splice(0,1);f.save();assert.equal(f.ctx.purchaseOrders.length,0);
  f.ctx.canAccessPage=()=>false;f.ctx.openPOModal(null);f.save();assert.equal(f.ctx.purchaseOrders.length,0);assert.ok(f.messages.length>=3);
});
