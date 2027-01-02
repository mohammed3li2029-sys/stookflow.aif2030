const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
function fixture(){
 const one={id:'AIF-F26-TEST',version:'001',customer:'Original customer',date:'2026-12-20',items:[{name:'HNG',qty:1,price:1000}],terms:'Terms',payments:'Payment',notes:'First',attachments:[{name:'drawing.pdf',url:'local-file'}],createdBy:{name:'Original creator',at:'2026-12-20T10:00:00Z'},createdAt:'2026-12-20T10:00:00Z',edits:[]};
 const two={...structuredClone(one),version:'002',notes:'Second',createdBy:{name:'Second creator',at:'2026-12-21T10:00:00Z'},createdAt:'2026-12-21T10:00:00Z'};
 const parent={...structuredClone(two),versions:[one,two],contractProjectId:'PROJECT-A',contractedAt:'2026-12-22'};
 const fields={},messages=[];let mode='new',success=0;
 const field=id=>fields[id]??=({value:'',innerHTML:'',dataset:{},style:{}});
 const c={quotations:[parent,{...structuredClone(one),id:'AIF-F26-OTHER',versions:[{...structuredClone(one),id:'AIF-F26-OTHER'}]}],quoteLines:[],editingQuoteIdx:null,editingQuoteId:null,editingQuoteVersion:null,lang:'en',STR:{en:{modal:{save:'Save',cancel:'Cancel'}}},SALESPERSON_NAMES:{},Q_DEFAULT_TERMS_HTML:'Terms',RYAL:'SAR',profileData:{name:'Editor',email:'editor@test'},document:{getElementById:field,querySelectorAll:()=>[],querySelector:q=>q==='input[name="qSaveMode"]:checked'?{value:mode}:null,body:{insertAdjacentHTML(){}}},getQPickValue:()=>'',quoteIsContracted:q=>!!q?.contractProjectId,quoteDisplayStatus:q=>q?.status||'review',currentActorStamp:(name,at)=>({name,email:'editor@test',at}),showToast:m=>messages.push(m),showSuccessCheck:()=>success++,scrollQuoteModalTo(){},pgReset(){},closeQuoteModal(){},navigate(){},qFmtISODate:v=>v,quotePickersMarkup:()=>'',quoteTermsToolbarHTML:()=>'',arrangeQuoteHeaderFields(){},qSetRich:(el,v)=>el.innerHTML=v,renderQuoteLines(){},addQuoteLine(){},wireQuotePickers(){},wireQuoteValidityDays(){},wireQuoteSalespersonOptions(){},wireQuoteDatePicker(){},wireQuoteTermsEditor(){},initQuoteSpecificationAiToolbar(){}};
 vm.createContext(c);const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 vm.runInContext(slice('function quoteVersionLabel(','function deleteQuoteVersion(')+slice('function quotationTotals(','function updateQuoteTotals(')+slice('function openQuoteModal(','function arrangeQuoteHeaderFields(')+slice('function saveQuotation(','function dwHtml('),c);
 const open=(index=0,version='002')=>{const p=index===null?null:c.quotations[Number(index)];c.openQuoteModal(index,version);const q=p?c.quoteVersionOf(p,version):one;for(const [id,v]of Object.entries({qIdSuffix:q.id.replace('AIF-F',''),qCustomer:q.customer,qContactName:'',qPhone:'',qEmail:'',qAddress:'',qEngineeringFollow:'',qDiscount:'0',qDiscountAfterTax:'0'}))field(id).value=v;field('qDateTrig').dataset.value=q.date;};
 return {c,field,open,messages,setMode:v=>mode=v,success:()=>success};
}
test('editing revision 002 after a realtime reorder saves revision 003 under the same quote number',()=>{
 const f=fixture();f.open(0,'002');const previous=JSON.stringify(f.c.quotations[0].versions),other=JSON.stringify(f.c.quotations[1]);f.c.quotations.reverse();f.field('qCustomer').value='Revised customer';f.c.saveQuotation();
 assert.equal(f.success(),1);assert.equal(f.messages.length,0);assert.equal(f.c.quotations.length,2);assert.equal(JSON.stringify(f.c.quotations[0]),other);
 const saved=f.c.quotations[1];assert.equal(saved.id,'AIF-F26-TEST');assert.equal(saved.version,'003');assert.equal(saved.versions.length,3);assert.equal(JSON.stringify(saved.versions.slice(0,2)),previous);assert.equal(saved.customer,'Revised customer');assert.equal(saved.total,1150);
 assert.equal(saved.contractProjectId,'PROJECT-A');assert.equal(saved.status,'contracted');assert.equal(saved.versions[2].createdBy.name,'Editor');assert.equal(saved.versions[2].attachments[0].name,'drawing.pdf');
 saved.versions[2].attachments[0].name='changed';assert.equal(saved.versions[1].attachments[0].name,'drawing.pdf');
});
test('string indices are normalized when opening a saved revision',()=>{
 const f=fixture();f.open('0','002');assert.equal(f.c.editingQuoteIdx,0);assert.equal(f.c.editingQuoteId,'AIF-F26-TEST');f.c.saveQuotation();assert.equal(f.success(),1);assert.equal(f.c.quotations[0].version,'003');
});
test('updating revision 002 in place after reorder does not create another quote or revision',()=>{
 const f=fixture();f.open();f.setMode('same');const first=JSON.stringify(f.c.quotations[0].versions[0]);f.c.quotations.reverse();f.field('qNotes').innerHTML='Edited second';f.c.saveQuotation();
 assert.equal(f.success(),1);assert.equal(f.c.quotations.length,2);const p=f.c.quotations[1];assert.equal(p.version,'002');assert.equal(p.versions.length,2);assert.equal(p.versions[1].notes,'Edited second');assert.equal(JSON.stringify(p.versions[0]),first);assert.equal(p.edits.length,1);
});
test('new revisions use the highest current saved number even when an older revision is edited',()=>{
 const f=fixture();f.open(0,'001');f.c.quotations[0].versions.push({...structuredClone(f.c.quotations[0].versions[1]),version:'004'});f.c.saveQuotation();assert.equal(f.c.quotations[0].version,'005');assert.deepEqual(Array.from(f.c.quotations[0].versions,v=>v.version),['001','002','004','005']);
});
test('a different quotation using the requested number still blocks saving',()=>{
 const f=fixture();f.open();const before=JSON.stringify(f.c.quotations);f.field('qIdSuffix').value='26-OTHER';f.c.saveQuotation();assert.equal(f.success(),0);assert.match(f.field('qIdSuffixError').textContent,/already used/);assert.equal(JSON.stringify(f.c.quotations),before);
});
test('creating a new quotation with an existing number is still rejected',()=>{
 const f=fixture();f.open(null);f.c.quoteLines=[{name:'HNG',qty:1,price:1000}];f.c.saveQuotation();assert.equal(f.success(),0);assert.match(f.field('qIdSuffixError').textContent,/already used/);
});
test('an edited quotation deleted during editing is not recreated or written over another quote',()=>{
 const f=fixture();f.open();f.c.quotations.splice(0,1);const before=JSON.stringify(f.c.quotations);f.c.saveQuotation();assert.equal(f.success(),0);assert.match(f.messages[0],/removed or changed/);assert.equal(JSON.stringify(f.c.quotations),before);
});
test('a fresh quotation still starts at revision 001, including after editing another quote',()=>{
 const f=fixture();f.open();f.open(null);f.field('qIdSuffix').value='26-NEW';f.c.quoteLines=[{name:'HNG',qty:1,price:1000}];f.c.saveQuotation();assert.equal(f.success(),1);assert.equal(f.c.quotations[0].id,'AIF-F26-NEW');assert.equal(f.c.quotations[0].version,'001');assert.equal(f.c.quotations[0].versions.length,1);
});
