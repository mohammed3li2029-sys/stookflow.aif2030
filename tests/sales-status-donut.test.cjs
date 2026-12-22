const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('js/app.js','utf8');
const code=source.slice(source.indexOf('function salesStatusDonutPaths('),source.indexOf('function renderSalesDashboard('));
function context(extra={}){const ctx={lang:'en',salesDashEsc:s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;'),salesDashCompact:n=>String(n||0),RYAL:'SAR',...extra};vm.createContext(ctx);vm.runInContext(code,ctx);return ctx;}
const rows=counts=>counts.map((count,index)=>({label:['Sent','Under review','Contracted'][index],list:{length:count},value:count*100}));
test('donut uses real proportions, supports zero and tiny categories, and safely renders labels',()=>{
 const ctx=context();for(const counts of [[2,1,0],[0,0,0],[1,0,0],[1,100000,0]])for(const flat of [0,.5,1]){
  const shapes=ctx.salesStatusDonutPaths(rows(counts),flat);assert.equal(shapes.length,3);
  shapes.forEach((shape,i)=>{assert.equal(!!shape.top,counts[i]>0);assert.doesNotMatch(shape.top+shape.walls,/NaN|Infinity/);});
 }
 const markup=ctx.renderSalesStatusCard(rows([2,1,0]),999);assert.match(markup,/data-donut-count>3</);assert.match(markup,/Sent: 2 \(67%\)/);assert.equal((markup.match(/class="sd-donut-slice"/g)||[]).length,2);
 const empty=ctx.renderSalesStatusCard(rows([0,0,0]),0);assert.doesNotMatch(empty,/NaN|Infinity|class="sd-donut-slice"/);assert.match(empty,/data-donut-count>0</);
 const unsafe=rows([1,0,0]);unsafe[0].label='<unsafe>';assert.match(ctx.renderSalesStatusCard(unsafe,1),/&lt;unsafe>/);
});
test('side faces keep a consistent winding so overlapping corners stay filled throughout rotation',()=>{
 const ctx=context();for(const turn of [0,.4,1.6,3.2,5.8])for(const flat of [0,.5])for(const shape of ctx.salesStatusDonutPaths(rows([46,32,22]),flat,turn)){
  const faces=shape.walls.match(/M[^Z]+Z/g)||[];assert.ok(faces.length);
  for(const face of faces){const points=face.slice(1,-1).split('L').map(p=>p.split(' ').map(Number));const area=points.reduce((s,p,i)=>{const n=points[(i+1)%points.length];return s+p[0]*n[1]-n[0]*p[1];},0);assert.ok(area>=-.01,'a reversed face would cut a hole in overlapping sides');}
 }
});
function fixture(reduced=false){
 const frames=[];let observer;const make=dataset=>({dataset:dataset||{},textContent:'',style:{},attrs:{},events:{},classList:{values:new Set(),add(v){this.values.add(v);},toggle(v,on){on?this.values.add(v):this.values.delete(v);}},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){this.events[k]=fn;}});
 const items=rows([2,1,0]),buttons=items.map((_,i)=>make({donutSelect:String(i)})),views=['3d','flat'].map(v=>make({donutView:v}));
 const count=make(),label=make(),value=make(),center=make(),empty=make(),colour=make();count.textContent='3';
 const slices=[0,1].map(i=>{const s=make({donutSlice:String(i)}),top=make(),wall=make();s.querySelector=q=>q==='.sd-donut-top'?top:wall;return s;});
 const card=make({statusRows:JSON.stringify(items.map(r=>({label:r.label,count:r.list.length,value:r.value})))});card.isConnected=true;
 card.querySelector=q=>({ '[data-donut-count]':count,'[data-donut-label]':label,'[data-donut-value]':value,'.sd-donut-center':center,'.sd-donut-empty':empty,'[data-donut-colour]':colour })[q];
 card.querySelectorAll=q=>({'[data-donut-slice]':slices,'[data-donut-select]':buttons,'[data-donut-view]':views})[q];
 const ctx=context({document:{querySelector:()=>card},window:{matchMedia:()=>({matches:reduced})},requestAnimationFrame:fn=>frames.push(fn),IntersectionObserver:class{constructor(callback){this.callback=callback;observer=this;}observe(){}disconnect(){}}});
 const frame=t=>frames.splice(0).forEach(fn=>fn(t));ctx.initSalesStatusAnimation();return {ctx,card,count,label,value,slices,buttons,views,center,frames,frame,get observer(){return observer;}};
}
test('entry waits for visibility; selecting and resetting categories shows the right count and value',()=>{
 const f=fixture();assert.equal(f.count.textContent,'0');assert.equal(f.frames.length,0);f.observer.callback([{isIntersecting:false}]);assert.equal(f.frames.length,0);
 f.observer.callback([{isIntersecting:true}]);f.frame(0);f.frame(700);assert.equal(f.count.textContent,'3');
 f.buttons[1].events.click();f.frame(800);f.frame(1500);assert.equal(f.count.textContent,'1');assert.equal(f.label.textContent,'Under review');assert.equal(f.value.innerHTML,'100 SAR');assert.equal(f.slices[1].attrs['aria-pressed'],'true');
 f.center.events.click();f.frame(1600);f.frame(2300);assert.equal(f.count.textContent,'3');assert.equal(f.value.innerHTML,'300 SAR');
 f.buttons[0].events.click();f.frame(2400);f.buttons[1].events.click();f.frame(2450);f.frame(3200);assert.equal(f.count.textContent,'1');
 f.views[1].events.click();f.frame(3300);f.frame(4200);assert.equal(f.views[1].attrs['aria-pressed'],'true');assert.doesNotMatch(f.slices[0].querySelector('.sd-donut-top').attrs.d,/NaN/);
 f.buttons[0].events.click();f.card.isConnected=false;f.frame(4300);assert.equal(f.frames.length,0);
});
test('reduced motion keeps counts and view changes immediate without animation frames',()=>{
 const f=fixture(true);assert.equal(f.frames.length,0);assert.equal(f.observer,undefined);assert.equal(f.count.textContent,'3');f.buttons[1].events.click();assert.equal(f.count.textContent,1);f.views[1].events.click();assert.equal(f.frames.length,0);
});
