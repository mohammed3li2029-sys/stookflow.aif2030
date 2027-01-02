const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
function fixture(){
 const fields={};const field=id=>fields[id]??=({value:'',textContent:'',innerHTML:'',style:{},classList:{add(){},remove(){}},addEventListener(event,fn){this[event]=fn;}});
 const legacy={id:'PO-002400',projectId:'A',supplier:'Al-Bina Steel Co.',date:'2026-12-20',items:[{name:'Steel',qty:2,unit:'ton'}],status:'approved',approvedBy:{name:'Approver'},receivedBy:{name:'Receiver'},stockApplied:true};
 const c={purchaseOrders:[legacy],poCounter:2294,projects:[{id:'A',contractNo:'CON-A',client:'Client A',poRefs:[]}],inventoryData:[],usersData:[],lang:'en',URL,window:{location:{href:'http://localhost/'}},STR:{en:{modal:{cancel:'Cancel'}}},ICONS:{eye:'',edit:'',trash:'',purchase:''},escapeHtml:v=>String(v),document:{getElementById:field},canAccessPage:()=>true,refreshTopbarDate(){},showToast(){},projectIndexForRef:()=>0,poCurrentUserSnapshot:()=>({name:'Creator'}),saveAllData(){},showSuccessCheck:(_msg,fn)=>fn(),navigate(){},reportFilteredDate:data=>data};
 vm.createContext(c);const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 vm.runInContext(slice('function qPad2(','function qFmtISODate(')+slice('function qDateISOOf(','function qSetDateISO('),c);
 vm.runInContext(slice('function purchaseRequestNumber(','function poCurrentUserSnapshot('),c);
 vm.runInContext(slice('function purchaseProjectCaption(','function renderProjTeamTab('),c);
 vm.runInContext(slice('let poLines = []','/* ── View PO Document ── */'),c);
 vm.runInContext(slice('function getPurchasesData(','function getDisbursementData(')+slice('function buildPODocHTML(','let poDocIdx ='),c);
 vm.runInContext('renderPoLines=()=>{};updatePOTotals=()=>{};',c);c.refreshProjectPurchases=()=>{};
 return {c,field,legacy,lines:()=>vm.runInContext("poLines=[{name:'Steel',qty:3,unit:'ton',notes:'Order note'}];",c),save:()=>field('poSave').click()};
}
test('legacy PO numbers display as PR with their exact digits and other references stay unchanged',()=>{
 const {c}=fixture();for(const [input,output]of [['PO-002400','PR-002400'],['PR-2401','PR-2401'],['CON-123','CON-123'],['POLE-1','POLE-1'],[null,'']])assert.equal(c.purchaseRequestNumber(input),output);
});
test('new PR numbers continue across existing PO and PR records without changing their keys',()=>{
 const {c}=fixture();c.purchaseOrders.push({id:'PR-2500'},{id:'UNRELATED-999999'});const old=JSON.stringify(c.purchaseOrders);
 assert.equal(c.nextPOId(),'PR-2501');assert.equal(c.nextPOId(),'PR-2502');assert.equal(JSON.stringify(c.purchaseOrders),old);
});
test('editing an old request retains its stored key, project, approval and receipt metadata',()=>{
 const f=fixture();f.c.openPOModal(0);assert.equal(f.field('poModalBadge').textContent,'PR-002400');f.lines();f.field('poNotes').value='Updated';f.save();
 const p=f.c.purchaseOrders[0];assert.equal(p.id,'PO-002400');assert.equal(p.projectId,'A');assert.equal(p.approvedBy.name,'Approver');assert.equal(p.receivedBy.name,'Receiver');assert.equal(p.stockApplied,true);assert.equal(p.notes,'Updated');assert.equal(p.items[0].qty,3);
});
test('new linked requests use PR numbering and preserve project navigation',()=>{
 const f=fixture();f.c.openPOModal(null,'A');f.lines();f.save();assert.equal(f.c.purchaseOrders[0].id,'PR-2401');assert.equal(f.c.purchaseOrders[0].projectId,'A');assert.equal(f.c.purchaseOrders[0].projectContractNo,'CON-A');assert.equal(f.c.purchaseOrders[1].id,'PO-002400');
});
test('preview, print, reports and project tab show PR while action references remain canonical',()=>{
 const f=fixture(),before=JSON.stringify(f.legacy);const doc=f.c.buildPODocHTML(f.legacy);assert(doc.includes('PR-002400'));assert(!doc.includes('PO-002400'));assert(doc.includes('Purchase Request'));
 assert.equal(f.c.getPurchasesData()[0].id,'PR-002400');const project=f.c.renderProjPurchasesTab(f.c.projects[0],0,{});assert(project.includes('<td>PR-002400</td>'));assert(project.includes('PO-002400'));assert.equal(JSON.stringify(f.legacy),before);
 f.c.lang='ar';assert(f.c.buildPODocHTML(f.legacy).includes('PR-002400'));
});
