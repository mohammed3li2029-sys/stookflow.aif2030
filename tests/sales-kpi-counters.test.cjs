const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
const code=source.slice(source.indexOf('function salesDashCompact('),source.indexOf('function salesDashInitials('));
function fixture(reduced=false){
  const elements=[['120','integer'],['153000','compact'],['67','percent'],['0','integer']].map(([target,format])=>({dataset:{salesCount:target,salesFormat:format},textContent:'',isConnected:true}));
  const frames=[];let observer;
  const ctx={document:{querySelectorAll:()=>elements},window:{matchMedia:()=>({matches:reduced})},requestAnimationFrame:fn=>frames.push(fn),IntersectionObserver:class{constructor(callback){this.callback=callback;observer=this;}disconnect(){}observe(){}unobserve(){}}};
  vm.createContext(ctx);vm.runInContext(code,ctx);
  function frame(time){const current=frames.splice(0);current.forEach(callback=>callback(time));}
  return {ctx,elements,frames,frame,get observer(){return observer;},show(){observer.callback(elements.map(target=>({target,isIntersecting:true})));}};
}
test('sales KPI counts, money and percentages animate only when visible and finish exactly',()=>{
  const f=fixture();f.ctx.initSalesKpiCounters();assert.deepEqual(f.elements.map(e=>e.textContent),['0','0','0%','0']);assert.equal(f.frames.length,0);
  f.show();f.frame(0);f.frame(400);assert.ok(Number(f.elements[0].textContent)>0&&Number(f.elements[0].textContent)<120);
  f.frame(1000);assert.deepEqual(f.elements.map(e=>e.textContent),['120','153K','67%','0']);assert.equal(f.frames.length,0);
  f.ctx.initSalesKpiCounters();assert.equal(f.frames.length,0);assert.equal(f.elements[0].textContent,'120');
});
test('changing a target cancels stale frames and animates to the newest value',()=>{
  const f=fixture();f.ctx.initSalesKpiCounters();f.show();f.frame(0);f.frame(300);
  f.elements[0].dataset.salesCount='250';f.ctx.initSalesKpiCounters();f.show();f.frame(400);f.frame(1400);
  assert.equal(f.elements[0].textContent,'250');assert.equal(f.frames.length,0);
});
test('reduced motion shows final values and detached elements stop animating',()=>{
  const f=fixture(true);f.ctx.initSalesKpiCounters();assert.deepEqual(f.elements.map(e=>e.textContent),['120','153K','67%','0']);assert.equal(f.observer,undefined);assert.equal(f.frames.length,0);
  const normal=fixture();normal.ctx.initSalesKpiCounters();normal.show();normal.elements.forEach(e=>e.isConnected=false);normal.frame(0);assert.equal(normal.frames.length,0);
});
