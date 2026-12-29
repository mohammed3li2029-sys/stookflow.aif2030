const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'../assets/pricing');
const source=fs.readFileSync(path.join(root,'pricing.js'),'utf8');
const shapes=fs.readFileSync(path.join(root,'structure-shapes.js'),'utf8');
const translations=fs.readFileSync(path.join(root,'i18n.js'),'utf8');
const cfgStart=source.indexOf('const CFG =');
const settings=source.slice(cfgStart,source.indexOf('/* =====================================================================',cfgStart+1));
const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);
function geometryFixture(){const c=vm.createContext({Math});vm.runInContext(settings+'\n'+shapes+'\nglobalThis.config=CFG.ST;',c);return c;}
function options(c,values={}){return {shape:'trapezoid',S:16,L:36,L1:23.65,L2:16.45,H:.6,B:6,slope:.1,ps:1.5,gs:1.8,ST:c.config,load:'normal',...values};}

// Independent polygon checks: triangle areas in world coordinates rather than
// the trapezoid/perimeter equations used by the implementation.
function triangleArea(a,b,c){
  const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);
  return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;
}
function polygonArea(points){let area=0;for(let i=1;i<points.length-1;i++)area+=triangleArea(points[0],points[i],points[i+1]);return area;}
test('approved trapezoid footprint, roof and all walls agree with 3D polygons',()=>{
  const c=geometryFixture(),g=c.structureGeometry(options(c));
  near(g.area,320.8);near(g.frontLength,Math.hypot(16,7.2));
  assert.equal(g.H,.6);assert.equal(g.n,5);assert(g.bay<=6);assert(g.valid);
  const {S,H,rise:R,L1,L2}=g,D=Math.max(L1,L2),z=x=>D-(L1+(L2-L1)*x/S);
  const floor=[[0,0,z(0)],[S,0,z(S)],[S,0,D],[0,0,D]];
  const roofs=[[[0,H,z(0)],[0,H,D],[S/2,H+R,D],[S/2,H+R,z(S/2)]],[[S,H,z(S)],[S,H,D],[S/2,H+R,D],[S/2,H+R,z(S/2)]]];
  const walls=[... [0,S].map(x=>[[x,0,z(x)],[x,0,D],[x,H,D],[x,H,z(x)]]),[[0,0,z(0)],[S,0,z(S)],[S,H,z(S)],[S/2,H+R,z(S/2)],[0,H,z(0)]],[[0,0,D],[S,0,D],[S,H,D],[S/2,H+R,D],[0,H,D]]];
  near(g.area,polygonArea(floor));near(g.roofArea,roofs.reduce((sum,p)=>sum+polygonArea(p),0));near(g.wallArea,walls.reduce((sum,p)=>sum+polygonArea(p),0));
});
test('mirroring the front preserves quantities; equal sides reduce to a rectangle',()=>{
  const c=geometryFixture(),g=c.structureGeometry(options(c)),mirror=c.structureGeometry(options(c,{L1:16.45,L2:23.65}));
  for(const key of ['area','roofArea','wallArea','steel','lenRaf','lenGir','lenPur'])near(mirror[key],g[key]);
  const equal=c.structureGeometry(options(c,{L1:24,L2:24})),rect=c.structureGeometry(options(c,{shape:'rectangle',L:24}));
  for(const key of ['area','roofArea','wallArea','steel','wCols','wRaf','conn','wPur','wGir','brace'])near(equal[key],rect[key]);
  assert.equal(c.structureGeometry(options(c,{L1:0})).valid,false);
});

function calculator({shape='rectangle',coverage='full',clad=true,english=false,qty=1,vat=true,masonry=false,wallHeight=2.4,values={}}={}){
  const defaults={'s-span':17.76,'s-len':25.95,'s-ht':1,'s-trap-span':16,'s-side-left':23.65,'s-side-right':16.45,'s-trap-ht':.6,'s-wall-height':wallHeight,'s-bay':6,'s-slope':10,'s-ps':1.5,'s-gs':1.8,'s-price':3200,'s-waste':4,'s-margin':3.1,'s-fab':3000,'s-inst':1500,'s-cprice':85,...values};
  const fields={};
  for(const [id,value]of Object.entries(defaults))fields['#'+id]={id,value:String(value),validity:{valid:true},style:{setProperty(){}},closest(){return null;}};
  fields['#s-wall-height'].closest=selector=>selector==='[data-preview-only]'?{}:null;
  const get=id=>fields[id]??=({value:'',textContent:'',dataset:{},style:{setProperty(){}}});
  let result,preview;
  const c=vm.createContext({URLSearchParams,location:{search:english?'?lang=en':'?lang=ar'},localStorage:{getItem:()=>null},document:{activeElement:null,documentElement:{}},$ :get,$$:selector=>selector==='#pg-structures input[type=number]'?Object.values(fields).filter(f=>f.validity):[],savePricingDraft(){},fmt:(n,d=2)=>Number(n).toFixed(d)});
  const start=source.indexOf('const Struct = {'),end=source.indexOf('/* =====================================================================',start);
  const drawStart=source.indexOf('function drawStruct(p) {'),drawEnd=source.indexOf('/* =====================================================================',drawStart);
  vm.runInContext(translations+'\n'+settings+'\n'+shapes+'\n'+source.slice(drawStart,drawEnd)+'\n'+source.slice(start,end)+'\nglobalThis.calculator=Struct;',c);
  Object.assign(c.calculator,{ddShape:{value:shape},ddCoverage:{value:coverage},ddLoad:{value:'normal'},sw:{on:clad},masonrySw:{on:masonry},R:{qty,vat,render(data){result=data;}},V:{set(p){preview=p;}}});
  c.calculator.update();return {result,preview,c,fields};
}
test('rectangle prices and weights retain the previously shipped results',()=>{
  const full=calculator(),roof=calculator({coverage:'roof'}),none=calculator({clad:false});
  near(full.result.sale,116517.35148203031);near(roof.result.sale,106107.74516624083);
  for(const r of [full,roof,none])near(r.result.total.w,7977.136158705806);
  near(full.result.rows.find(r=>r.part==='clad-roof').c,39369.50335668643);
  near(full.result.rows.find(r=>r.part==='clad-walls').c,8771.2248);
});
test('angled-front coverage scopes, quantity, tax, margin and English report agree',()=>{
  const full=calculator({shape:'trapezoid'}),roof=calculator({shape:'trapezoid',coverage:'roof'}),none=calculator({shape:'trapezoid',clad:false});
  const two=calculator({shape:'trapezoid',qty:2}),net=calculator({shape:'trapezoid',vat:false}),english=calculator({shape:'trapezoid',english:true});
  near(full.result.stats[0].v,320.8);near(two.result.sale,full.result.sale*2);near(net.result.sale*1.15,full.result.sale);near(english.result.sale,full.result.sale);
  near(roof.result.rows.find(r=>r.part==='clad-walls').c,0);
  for(const r of [roof,none])near(r.result.total.w,full.result.total.w);
  assert(full.result.sale>roof.result.sale);assert(roof.result.sale>none.result.sale);
  assert(full.result.report.includes('23.65'));assert(full.result.report.includes('16.45'));assert(full.result.report.includes('320.80'));assert(full.result.report.includes('0.6'));
  assert(english.result.report.includes('Left side: 23.65 m'));assert(!/[\u0600-\u06ff]/.test(english.result.report));
  assert.equal(full.preview.shape,'trapezoid');assert.equal(full.result.status.lvl,'ok');
});
test('both preview shapes show only the selected covering and retain all dimensions',()=>{
  for(const shape of ['rectangle','trapezoid'])for(const [coverage,clad]of [['roof',true],['full',true],['full',false]]){
    const r=calculator({shape,coverage,clad}),svg=r.c.drawStruct(r.preview);
    assert(!/NaN|Infinity|undefined/.test(svg));
    assert.equal(svg.includes('data-cladding="roof"'),clad);
    assert.equal(svg.includes('data-cladding="walls"'),clad&&coverage==='full');
    assert(svg.includes('structure-ground-shadow'));assert(svg.includes('fill-opacity=".09"'));
    if(shape==='trapezoid')for(const label of ['23.65 m','16.45 m','16.00 m','0.60 m'])assert(svg.includes(label));
  }
});
test('only active dimension inputs participate in validation',()=>{
  const r=calculator({shape:'trapezoid'});
  r.fields['#s-span'].validity.valid=false;r.fields['#s-span'].closest=()=>({hidden:true});
  let latest;r.c.calculator.R.render=data=>{latest=data;};
  r.c.calculator.update();assert.equal(latest.canCopy,true);
  r.fields['#s-side-left'].validity.valid=false;r.c.calculator.update();assert.equal(latest.canCopy,false);
});

test('disabled or unused cladding prices never block copying; active invalid prices do',()=>{
  for(const clad of [false,true]){
    const r=calculator({clad});let latest;
    r.c.calculator.R.render=data=>latest=data;
    r.fields['#s-cprice'].validity.valid=false;
    r.c.calculator.update();assert.equal(latest.canCopy,!clad);
    r.fields['#s-cprice'].disabled=true;
    r.c.calculator.update();assert.equal(latest.canCopy,true);
  }
});

test('invalid active fields identify the field and limit in Arabic and English',()=>{
  for(const english of [false,true]){
    const r=calculator({english});let latest;
    r.c.calculator.R.render=data=>latest=data;
    Object.assign(r.fields['#s-waste'],{max:'100',validity:{valid:false,rangeOverflow:true}});
    r.fields['label[for="s-waste"]']={textContent:english?'Additional steel waste (%)':'هدر إضافي للحديد (%)'};
    r.c.calculator.update();assert.equal(latest.canCopy,false);
    assert(latest.status.text.includes('100'));
    assert(latest.status.text.includes(english?'Additional steel waste':'هدر إضافي للحديد'));
    if(english)assert(!/[\u0600-\u06ff]/.test(latest.status.text));
  }
});
test('shape and separate rectangle/angled dimensions survive saving; legacy drafts stay rectangular',()=>{
  let saved;
  const inputs=['s-span','s-len','s-ht','s-trap-span','s-side-left','s-side-right','s-trap-ht','s-wall-height'].map((id,i)=>({id,value:String([20,36,6,16,23.65,16.45,.6,2.4][i])}));
  const control=value=>({value,set(v){this.value=v;}});
  const mod={ddShape:control('trapezoid'),ddLoad:control('normal'),ddCoverage:control('roof'),R:{qtyDD:control(1),vat:false,vatSw:{set(v){mod.R.vat=v;}}},sw:{on:true,set(v){this.on=v;}},masonrySw:{on:true,set(v){this.on=v;}}};
  const c=vm.createContext({localStorage:{getItem:()=>null,setItem:(key,value)=>{saved=value;}},$:()=>({}),$$:()=>inputs});
  const start=source.indexOf('const PRICING_DRAFT_KEY'),end=source.indexOf('const IC =',start);
  vm.runInContext(source.slice(start,end),c);c.savePricingDraft('structures',mod);
  const draft=JSON.parse(saved);assert.equal(draft.pages.structures.controls.shape,'trapezoid');assert.equal(draft.pages.structures.inputs['s-side-right'],'16.45');assert.equal(draft.pages.structures.previewMasonry,true);
  inputs.forEach(i=>i.value='');mod.ddShape.value='rectangle';mod.masonrySw.on=false;c.restorePricingDraft('structures',mod);
  assert.equal(mod.ddShape.value,'trapezoid');assert.equal(inputs[0].value,'20');assert.equal(inputs[6].value,'0.6');assert.equal(inputs[7].value,'2.4');assert.equal(mod.masonrySw.on,true);
  delete draft.pages.structures.controls.shape;
  const old=vm.createContext({localStorage:{getItem:()=>JSON.stringify(draft)},$:()=>({}),$$:()=>inputs});
  vm.runInContext(source.slice(start,end),old);mod.ddShape.value='rectangle';old.restorePricingDraft('structures',mod);assert.equal(mod.ddShape.value,'rectangle');
});
test('masonry display and its height never change any price, weight, area or report',()=>{
  for(const shape of ['rectangle','trapezoid'])for(const coverage of ['roof','full'])for(const clad of [false,true]){
    const base=calculator({shape,coverage,clad});
    for(const wallHeight of [2.4,5,0,'invalid']){
      const wall=calculator({shape,coverage,clad,masonry:true,wallHeight});
      assert.equal(JSON.stringify(wall.result),JSON.stringify(base.result));
      const svg=wall.c.drawStruct(wall.preview);assert(svg.includes('data-preview-only="masonry"'));assert(!/NaN|Infinity|undefined/.test(svg));
      assert.equal(svg.includes('data-cladding="walls"'),clad&&coverage==='full');
      assert(!base.c.drawStruct(base.preview).includes('data-preview-only="masonry"'));
    }
  }
});
test('invalid visual-only wall values do not block copying the estimate',()=>{
  const r=calculator({shape:'trapezoid',masonry:true});let latest;
  r.c.calculator.R.render=data=>latest=data;r.fields['#s-wall-height'].validity.valid=false;
  r.c.calculator.update();assert.equal(latest.canCopy,true);assert.equal(latest.status.lvl,'ok');
});
test('printing freezes the latest complete preview and includes all cost rows',()=>{
  const r=calculator({shape:'trapezoid',coverage:'roof',masonry:true,wallHeight:3.2}),listeners={};
  let svg='',tableRenders=0,highlight='pending',cancelled;
  r.c.window={addEventListener:(type,fn)=>{listeners[type]=fn;}};
  r.c.cancelAnimationFrame=id=>{cancelled=id;};r.c.calculator.inited=true;
  Object.assign(r.c.calculator.V,{r:123,cur:{S:1,H:1},paint(){svg=r.c.drawStruct(this.cur);},highlight(value){highlight=value;}});
  r.c.calculator.R.renderTable=()=>{tableRenders++;};
  const start=source.indexOf("window.addEventListener('beforeprint'"),end=source.indexOf('const PAGES =',start);
  vm.runInContext(source.slice(start,end),r.c);listeners.beforeprint();
  assert.equal(cancelled,123);assert.equal(r.c.calculator.R.printing,true);assert.equal(tableRenders,1);assert.equal(highlight,null);
  for(const label of ['23.65 m','16.45 m','16.00 m','0.60 m'])assert(svg.includes(label));
  assert(svg.includes('data-cladding="roof"'));assert(!svg.includes('data-cladding="walls"'));
  assert(svg.includes('data-preview-only="masonry"'));assert(svg.includes('data-wall-height="3.20"'));
  listeners.afterprint();assert.equal(r.c.calculator.R.printing,false);assert.equal(tableRenders,2);
});
