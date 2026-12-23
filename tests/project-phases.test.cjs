const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
function functionSource(name){
  const start=source.indexOf(`function ${name}(`);
  assert.notEqual(start,-1,`Missing ${name}`);
  return source.slice(start,source.indexOf('\n}',start)+2);
}
const names=['moveProjectPhase','projectIndexForRef','phaseIndexForRef','phaseHandlerRef','refreshProjectPhases','renderProjPhasesTab','showAddPhaseModal','saveNewPhase','getPhaseProgressFromStatus','formatPhaseDate','calendarIcon','phaseDateField','standalonePhaseDateField','applyPhaseDatePicker','phaseDateToIso','updatePhaseDateField','updatePhaseField','deletePhase','savePhases','silentReplace','syncCurrentProject'];
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=value=>value.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
function project(id){return {id,phases:[{id:'P1',name:'One',notes:'',status:'notStarted'},{id:'P2',name:'Two',notes:'',status:'completed'}],progress:0};}
function fixture(){
  const writes=[],success=[],body={innerHTML:''},fields={};
  const overlay={dataset:{projectId:'A'},tab:'phases',querySelector(selector){return selector==='#projDetailBody'?body:selector==='[data-dtab].active'?{dataset:{dtab:this.tab}}:null;}};
  const context=vm.createContext({projects:[project('A'),project('B')],_suppressBackendSync:false,lang:'ar',STR:{ar:{projects:{}}},ICONS:{trash:''},escapeHtml,getPhaseLabel:id=>id,getPhaseStatusLabel:id=>id,saveProjectsToStorage(){},showToast(){},showSuccessCheck(message,callback){success.push({message,callback});},window:{StockFlowBackend:{enabled:true,syncRow(table,p){writes.push(p.id);}}},document:{getElementById(id){return id==='projDetailOverlay'?overlay:fields[id]||null;}}});
  vm.runInContext(names.map(functionSource).join('\n'),context);
  const html=context.renderProjPhasesTab(context.projects[0],0,{});
  function runHandler(prefix,input){
    const handler=[...html.matchAll(/(?:onchange|onclick)="([^"]*)"/g)].map(m=>decode(m[1])).find(code=>code.startsWith(prefix));
    assert.ok(handler,`No handler for ${prefix}`);
    context.input=input;
    vm.runInContext(handler.replace(/this\b/g,'input'),context);
  }
  function reload(){
    const b=project('B'),a=project('A');
    a.phases.reverse();
    context.silentReplace(context.projects,[b,a]);
  }
  return {context,writes,success,body,overlay,fields,html,runHandler,reload};
}
test('rendered phase handlers still edit the same project and phase after realtime reordering',()=>{
  const f=fixture();f.reload();
  const b=JSON.stringify(f.context.projects[0]);
  f.runHandler('updatePhaseField("A","P1",\'notes\'',{value:'ملاحظة "اختبار"'});
  f.runHandler('updatePhaseField("A","P1",\'status\'',{value:'completed'});
  f.runHandler('updatePhaseField("A","P1",\'resp\'',{value:'Engineer'});
  const phase=f.context.projects[1].phases.find(p=>p.id==='P1');
  assert.equal(phase.notes,'ملاحظة "اختبار"');assert.equal(phase.notesAr,phase.notes);
  assert.equal(phase.progress,100);assert.equal(phase.resp,'Engineer');
  assert.equal(JSON.stringify(f.context.projects[0]),b);
  assert.deepEqual(f.writes,['A','A','A']);
  f.runHandler('savePhases("A")');
  assert.equal(f.context.projects[1].progress,100);
  assert.match(f.body.innerHTML,/ملاحظة &quot;اختبار&quot;/);
});
test('text dates and native calendar retain their project and phase identity',()=>{
  const f=fixture();f.reload();
  f.runHandler('updatePhaseDateField("A","P1",\'start\'',{value:'19/12/2026'});
  f.runHandler('applyPhaseDatePicker("A","P1",\'end\'',{value:'2026-12-25'});
  const phase=f.context.projects[1].phases.find(p=>p.id==='P1');
  assert.equal(phase.start,'2026-12-19');assert.equal(phase.end,'2026-12-25');
  assert.equal(f.context.projects[0].phases[0].start,undefined);
});
test('add and delete use stable identities after the list changes',()=>{
  const f=fixture();f.context.showAddPhaseModal('A');
  assert.match(f.body.innerHTML,/saveNewPhase\(&quot;A&quot;\)/);
  f.reload();
  Object.assign(f.fields,{addPhaseName:{value:'New phase'},addPhaseNameAr:{value:'مرحلة'},addPhaseStart:{value:'19/12/2026'},addPhaseEnd:{value:''},addPhaseResp:{value:'Me'},addPhaseStatus:{value:'inProgress'}});
  f.context.saveNewPhase('A');
  assert.equal(f.context.projects[1].phases.length,3);assert.equal(f.context.projects[0].phases.length,2);
  f.runHandler('deletePhase("A","P1")');
  assert.equal(f.context.projects[1].phases.some(p=>p.id==='P1'),false);
  assert.equal(f.context.projects[0].phases.length,2);
});
test('deleted projects or phases never fall through to another array entry',()=>{
  const f=fixture();f.context.projects[0].phases.splice(0,1);
  f.context.updatePhaseField('A','P1','notes','wrong');f.context.deletePhase('A','P1');
  assert.equal(f.context.projects[0].phases[0].id,'P2');assert.equal(f.writes.length,0);
  f.context.silentReplace(f.context.projects,[project('B')]);
  f.runHandler('updatePhaseField("A","P1",\'notes\'',{value:'wrong'});
  f.runHandler('savePhases("A")');f.runHandler('deletePhase("A","P1")');
  assert.equal(f.writes.length,0);assert.equal(f.context.projects[0].phases.length,2);
});
test('saving one project cannot replace another project window or a different tab',()=>{
  const f=fixture();f.overlay.dataset.projectId='B';f.body.innerHTML='Project B';
  f.context.savePhases('A');assert.equal(f.body.innerHTML,'Project B');
  assert.equal(f.success[0].callback,undefined);
  f.overlay.dataset.projectId='A';f.overlay.tab='docs';f.body.innerHTML='Documents';
  f.context.savePhases('A');assert.equal(f.body.innerHTML,'Documents');
});

test('phase order moves to first, middle and last and persists only the intended project',()=>{
  const f=fixture(),p=f.context.projects[0];
  p.phases.push({id:'P3',name:'Three',status:'notStarted'},{id:'P4',name:'Four',status:'completed'});
  const originals=p.phases.slice(),other=JSON.stringify(f.context.projects[1]);
  const ids=()=>Array.from(p.phases,ph=>ph.id);
  f.context.moveProjectPhase('A','P4','P1',false);
  assert.deepEqual(ids(),['P4','P1','P2','P3']);
  f.context.moveProjectPhase('A','P4','P3',true);
  assert.deepEqual(ids(),['P1','P2','P3','P4']);
  f.context.moveProjectPhase('A','P1','P3',true);
  assert.deepEqual(ids(),['P2','P3','P1','P4']);
  for(const phase of originals)assert.ok(p.phases.includes(phase));
  assert.equal(JSON.stringify(f.context.projects[1]),other);
  assert.deepEqual(f.writes,['A','A','A']);
  assert.match(f.body.innerHTML,/phase-drag-handle/);
});
test('phase reorder resolves current identities after realtime changes and ignores stale targets',()=>{
  const f=fixture();f.reload();
  f.context.moveProjectPhase('A','P1','P2',false);
  assert.deepEqual(Array.from(f.context.projects[1].phases,ph=>ph.id),['P1','P2']);
  const writes=f.writes.length;
  f.context.moveProjectPhase('A','P1','P2',false);
  f.context.moveProjectPhase('A','gone','P2',true);
  f.context.moveProjectPhase('deleted','P1','P2',true);
  assert.equal(f.writes.length,writes);
});
test('legacy phases without ids can also be reordered without changing their data',()=>{
  const f=fixture(),p=f.context.projects[0];
  p.phases=[{name:'First',notes:'Keep this'},{name:'Second'},{name:'Third'}];
  f.context.moveProjectPhase('A',2,0,false);
  assert.deepEqual(Array.from(p.phases,ph=>ph.name),['Third','First','Second']);
  assert.equal(p.phases[1].notes,'Keep this');
});

test('Arabic-only and English-only additions are visible, persisted and survive reload',()=>{
  for(const [name,nameAr] of [['','مرحلة تركيب'],['New stage','']]){
    const f=fixture();f.context.projects[0].phases=undefined;
    Object.assign(f.fields,{addPhaseName:{value:name},addPhaseNameAr:{value:nameAr},addPhaseStart:{value:''},addPhaseEnd:{value:''},addPhaseResp:{value:''},addPhaseStatus:{value:'notStarted'}});
    f.context.saveNewPhase('A');
    const p=f.context.projects[0],phase=p.phases[0];
    assert.equal(phase.name,name||nameAr);assert.equal(phase.nameAr,nameAr||name);
    assert.deepEqual(f.writes,['A']);assert.ok(f.body.innerHTML.includes(name||nameAr));
    const saved=JSON.parse(JSON.stringify(p));f.context.silentReplace(f.context.projects,[saved]);
    assert.ok(f.context.renderProjPhasesTab(f.context.projects[0],0,{}).includes(name||nameAr));
  }
});
test('empty names do not create a phase or report a successful write',()=>{
  const f=fixture();Object.assign(f.fields,{addPhaseName:{value:' '},addPhaseNameAr:{value:''}});
  f.context.saveNewPhase('A');assert.equal(f.context.projects[0].phases.length,2);assert.equal(f.writes.length,0);
});
