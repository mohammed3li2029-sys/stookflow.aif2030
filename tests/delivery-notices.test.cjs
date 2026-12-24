const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
function extract(name){
  let start=source.indexOf(`function ${name}(`);
  if(source.slice(start-6,start)==='async ')start-=6;
  const end=source.indexOf('\n}',start);
  assert.ok(start>=0&&end>start,name);
  return source.slice(start,end+2);
}
const escapeHtml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fixture(){
  const notice={id:'DN-TEST',number:'DN-26-001',date:'2026-12-19',customer:'عميل تجريبي',projectNo:'AIF-001',location:'تبوك',contact:'مهندس الموقع',createdBy:{name:'Creator'},items:[{desc:'Steel structure',qty:'5',notes:'Test'}],shipper:'LEGACY-SHIPPER',driver:'LEGACY-DRIVER',driverPhone:'LEGACY-PHONE'};
  const actor={name:'Approver',email:'approver@example.test',signature:'data:image/svg+xml;base64,PHN2Zy8+'};
  const calls={sync:0,toasts:[],confirm:0};
  const context=vm.createContext({lang:'ar',notice,actor,dnLocalApprovals:new Map(),window:{location:{protocol:'https:',hostname:'example.com'},StockFlowBackend:{enabled:true}},deliveryNotices:[notice],currentPage:'documents',currentUserPerms:['documents'],isRootUser:()=>false,poCurrentUserSnapshot:()=>actor,escapeHtml,cwActorName:()=>'',dnCreator:n=>n.createdBy.name,syncDeliveryNotices:()=>calls.sync++,showToast:m=>calls.toasts.push(m),showConfirm:async()=>{calls.confirm++;return true;},navigate(){},document:{getElementById:()=>null}});
  context.usersData=[];
  context.showPurchaseOrderActionConfirm=async(po,action,options)=>{calls.approvalDialog={po,action,options};return context.showConfirm();};
  ['deliveryText','dnContentSnapshot','dnIsLocalDemo','dnWithLocalApproval','approveDeliveryNotice','dnApprovalDate','buildDeliverySheet','formatPhaseDate','phaseDateToIso'].forEach(name=>vm.runInContext(extract(name),context));
  vm.runInContext("function canApproveDeliveryNotices(){return isRootUser() || currentUserPerms.includes('documents');}",context);
  return {context,notice,actor,calls};
}
test('approval records a signature snapshot and Riyadh date/day, and cannot be repeated',async()=>{
  const f=fixture();await f.context.approveDeliveryNotice('DN-TEST');
  assert.equal(f.calls.sync,1);assert.equal(f.notice.approvedBy.name,'Approver');
  assert.equal(f.calls.approvalDialog.action,'approve');
  assert.equal(f.calls.approvalDialog.po.preparedBy.name,'Creator');
  assert.equal(f.calls.approvalDialog.options.zIndex,10001);
  const signature=f.notice.approvedBy.signature;f.actor.signature='changed';
  assert.equal(f.notice.approvedBy.signature,signature);
  assert.ok(f.notice.approvedAt);assert.ok(f.context.dnApprovalDate(f.notice.approvedAt).day);
  await f.context.approveDeliveryNotice('DN-TEST');assert.equal(f.calls.sync,1);
});
test('approval requires section access and a saved signature',async()=>{
  const f=fixture();f.actor.signature=null;
  await f.context.approveDeliveryNotice('DN-TEST');assert.equal(f.calls.sync,0);assert.equal(f.calls.confirm,0);
  f.actor.signature='signature';f.context.currentUserPerms=[];
  await f.context.approveDeliveryNotice('DN-TEST');assert.equal(f.calls.sync,0);
});
test('a notice changed during confirmation must be reviewed again',async()=>{
  const f=fixture();f.context.showConfirm=async()=>{f.notice.items[0].qty='10';return true;};
  await f.context.approveDeliveryNotice('DN-TEST');assert.equal(f.calls.sync,0);assert.equal(f.notice.approvedBy,undefined);
});
test('local demo approval without a signature stays out of persistent data',async()=>{
  const f=fixture();f.context.window.location={protocol:'file:',hostname:''};f.context.window.StockFlowBackend.enabled=false;f.actor.signature=null;
  await f.context.approveDeliveryNotice('DN-TEST');
  assert.equal(f.calls.sync,0);assert.equal(f.notice.approvedBy,undefined);
  assert.equal(f.context.dnWithLocalApproval(f.notice).approvedBy.localTest,true);
  assert.match(f.context.buildDeliverySheet(f.notice),/اعتماد تجريبي محلي/);
  f.context.window.StockFlowBackend.enabled=true;
  assert.equal(f.context.dnWithLocalApproval(f.notice).approvedBy,undefined);
  await f.context.approveDeliveryNotice('DN-TEST');assert.equal(f.calls.sync,0);
});
test('print has three empty handwriting boxes, real item rows, and a separate system approval',async()=>{
  const f=fixture();delete f.notice.driver;delete f.notice.driverPhone;await f.context.approveDeliveryNotice('DN-TEST');
  for(const lang of ['ar','en']){
    f.context.lang=lang;
    const html=f.context.buildDeliverySheet(f.notice);
    assert.equal((html.match(/class="dn-manual-box"/g)||[]).length,3);
    assert.equal((html.match(/class="cw-td-idx"/g)||[]).length,1);
    assert.match(html,/dn-system-approval/);assert.match(html,/Approver/);assert.match(html,/data:image/);
    assert.doesNotMatch(html,/LEGACY-(SHIPPER|DRIVER|PHONE)/);
    assert.match(html,new RegExp(`dir="${lang==='ar'?'rtl':'ltr'}"`));
  }
});
test('printing waits for the signature image and cleans up after printing',async()=>{
  const f=fixture(),events={},listeners={};let printed=0;
  const image={complete:false,addEventListener(name,handler){events[name]=handler;},removeEventListener(){}};
  const host={dataset:{},innerHTML:'',querySelectorAll:()=>[image]};
  Object.assign(f.context,{setTimeout,clearTimeout,window:{...f.context.window,addEventListener(name,handler){listeners[name]=handler;},removeEventListener(){},print(){printed++;}},document:{getElementById:()=>host,createElement:()=>({remove(){}}),head:{appendChild(){}},fonts:{ready:Promise.resolve()}}});
  vm.runInContext(extract('printDeliveryNotice'),f.context);
  const printing=f.context.printDeliveryNotice('DN-TEST');
  assert.equal(printed,0);assert.equal(host.dataset.printing,'1');
  events.load();await printing;assert.equal(printed,1);
  listeners.afterprint();assert.equal(host.innerHTML,'');assert.equal(host.dataset.printing,undefined);
});
test('project defaults map project name, customer and contract number to the delivery fields',()=>{
  const f=fixture();f.context.projects=[{id:'A',name:'Project A',nameAr:'مشروع أ',contractNo:'CON-123',client:'Client A',clientAr:'عميل أ',clientPhone:'0501234567',location:'Tabuk',locationAr:'تبوك'},{id:'B',client:'Client B'}];
  vm.runInContext(extract('dnProjectDefaults'),f.context);
  f.context.projects.reverse();
  const defaults=f.context.dnProjectDefaults('A');
  assert.equal(defaults.projectId,'A');assert.equal(defaults.projectNo,'CON-123');
  assert.equal(defaults.customer,'مشروع أ');assert.equal(defaults.contact,'عميل أ');assert.equal(defaults.phone,'0501234567');assert.equal(defaults.location,'تبوك');
  f.context.lang='en';assert.equal(f.context.dnProjectDefaults('A').customer,'Project A');assert.equal(f.context.dnProjectDefaults('A').contact,'Client A');
  assert.equal(f.context.dnProjectDefaults('B').projectNo,'');
  assert.equal(Object.keys(f.context.dnProjectDefaults(null)).length,0);
});
test('delivery form collection retains the selected project ID and allows no project',()=>{
  const f=fixture(),fields={dnLinkedProject:{value:'A'},dnProjectNo:{value:'A'},dnCustomer:{value:'Client'},dnPhone:{value:'0501234567'}};
  f.context.document.getElementById=id=>fields[id]||null;
  vm.runInContext(extract('dnCollect'),f.context);
  assert.equal(f.context.dnCollect().projectId,'A');assert.equal(f.context.dnCollect().phone,'0501234567');
  fields.dnLinkedProject.value='';assert.equal(f.context.dnCollect().projectId,'');
});
test('confirmed deletion targets the notice ID and respects delete permission',()=>{
  const f=fixture();let denied=0;
  f.context.canDeleteRecords=()=>false;f.context.denyDeletePermission=()=>denied++;
  vm.runInContext(extract('deleteDeliveryNoticeDirect'),f.context);
  f.context.deleteDeliveryNoticeDirect('DN-TEST');assert.equal(denied,1);assert.equal(f.context.deliveryNotices.length,1);
  f.context.canDeleteRecords=()=>true;
  f.context.deliveryNotices.unshift({id:'OTHER'});
  f.context.deleteDeliveryNoticeDirect('DN-TEST');
  assert.equal(f.context.deliveryNotices.length,1);assert.equal(f.context.deliveryNotices[0].id,'OTHER');assert.equal(f.calls.sync,1);
});

test('unapproved notices remain editable; approved notices require system administrator',()=>{
 const f=fixture();vm.runInContext(extract('canEditDeliveryNotice')+'\n'+extract('denyApprovedDeliveryEdit')+'\n'+extract('showDeliveryNoticeModal'),f.context);
 assert.equal(f.context.canEditDeliveryNotice(f.notice),true);
 f.notice.approvedBy={name:'Approver'};
 assert.equal(f.context.canEditDeliveryNotice(f.notice),false);
 f.context.showDeliveryNoticeModal(f.notice.id);assert.equal(f.calls.toasts.length,1);
 f.context.isRootUser=()=>true;assert.equal(f.context.canEditDeliveryNotice(f.notice),true);
});
test('approval while the edit form is open blocks a non-admin save',()=>{
 const f=fixture(),save={};let removed=false;
 const overlay={style:{},querySelector:()=>save,remove:()=>{removed=true;}};
 f.context.document={createElement:()=>overlay,body:{appendChild(){}},getElementById:()=>({focus(){}})};
 f.context.ICONS={};f.context.cwField=()=>'';f.context.dnItemRow=()=>'';f.context.dnCollect=()=>({...f.notice,customer:'Changed'});
 vm.runInContext(extract('canEditDeliveryNotice')+'\n'+extract('denyApprovedDeliveryEdit')+'\n'+extract('showDeliveryNoticeModal'),f.context);
 f.context.showDeliveryNoticeModal(f.notice.id);assert.equal(typeof save.onclick,'function');
 f.notice.approvedBy={name:'Another user'};save.onclick();
 assert.equal(f.calls.sync,0);assert.equal(removed,false);assert.equal(f.notice.customer,'عميل تجريبي');
 f.context.isRootUser=()=>true;save.onclick();assert.equal(f.calls.sync,1);assert.equal(f.notice.customer,'Changed');assert.equal(f.notice.approvedBy,null);
});

test('optional driver fields are collected as text and appear individually in both print languages',()=>{
 const f=fixture(),fields={dnDriver:{value:'  سائق <تجربة>  '},dnDriverPhone:{value:'0500123456'},dnDriverId:{value:'0012345678'},dnVehiclePlate:{value:'ABC 0123'}};
 f.context.document.getElementById=id=>fields[id]||null;
 vm.runInContext(extract('dnCollect'),f.context);
 const data=f.context.dnCollect();assert.equal(data.driver,'سائق <تجربة>');assert.equal(data.driverPhone,'0500123456');assert.equal(data.driverId,'0012345678');assert.equal(data.vehiclePlate,'ABC 0123');
 for(const language of ['ar','en']){
  f.context.lang=language;
  const html=f.context.buildDeliverySheet({...f.notice,...data});
  assert.match(html,/سائق &lt;تجربة&gt;/);assert.match(html,/0500123456/);assert.match(html,/0012345678/);assert.match(html,/ABC 0123/);
  assert.equal((html.match(/class="dn-written-value"/g)||[]).length,4);
  const partial=f.context.buildDeliverySheet({...f.notice,driver:'Only name',driverPhone:'',driverId:'',vehiclePlate:''});
  assert.equal((partial.match(/class="dn-written-value"/g)||[]).length,1);
  assert.match(partial,/Only name/);
 }
});
test('driver changes count as notice content changes for approval and conflict checks',()=>{
 const f=fixture(),before=f.context.dnContentSnapshot(f.notice);
 for(const key of ['driver','driverPhone','driverId','vehiclePlate'])assert.notEqual(f.context.dnContentSnapshot({...f.notice,[key]:'new value'}),before);
});
