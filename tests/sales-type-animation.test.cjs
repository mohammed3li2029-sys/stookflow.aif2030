const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
function fixture(reduced=false){
  const ring={attrs:{},setAttribute(name,value){this.attrs[name]=value;}};
  const label={textContent:'60%'},counter={dataset:{sdCounter:'60'},textContent:'60%'};
  const group={dataset:{sdRingPercent:'60'},querySelector:s=>s==='.sd-radial-progress'?ring:label};
  const card={isConnected:true,querySelector:()=>({}),querySelectorAll:s=>s==='[data-sd-ring-percent]'?[group]:[counter]};
  const frames=[];let observer;
  const ctx={document:{querySelector:()=>card},window:{matchMedia:()=>({matches:reduced})},requestAnimationFrame:fn=>frames.push(fn),
    IntersectionObserver:class {constructor(callback){this.callback=callback;observer=this;}observe(){}disconnect(){this.disconnected=true;}}};
  vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf('let salesTypeObserver ='),src.indexOf('function renderSalesTypePerformance(')),ctx);
  return {ctx,card,ring,label,counter,frames,get observer(){return observer;},step(time){assert.ok(frames.length);frames.shift()(time);}};
}
test('radial bars and percentages start on visibility and reach the real values smoothly',()=>{
  const f=fixture();f.ctx.initSalesTypeAnimation();assert.equal(f.counter.textContent,'0%');assert.equal(f.frames.length,0);
  f.observer.callback([{isIntersecting:false}]);assert.equal(f.frames.length,0);
  f.observer.callback([{isIntersecting:true}]);f.step(0);f.step(450);
  assert.ok(parseInt(f.counter.textContent)>0&&parseInt(f.counter.textContent)<60);
  const middle=parseFloat(f.ring.attrs['stroke-dasharray']);assert.ok(middle>0&&middle<45);
  f.step(1200);assert.equal(f.counter.textContent,'60%');assert.equal(f.label.textContent,'60%');
  assert.equal(f.ring.attrs['stroke-dasharray'],'45 55');assert.equal(f.frames.length,0);
});
test('reduced motion keeps final values; leaving the page stops animation',()=>{
  const reduced=fixture(true);reduced.ctx.initSalesTypeAnimation();assert.equal(reduced.counter.textContent,'60%');assert.equal(reduced.frames.length,0);assert.equal(reduced.observer,undefined);
  const f=fixture();f.ctx.initSalesTypeAnimation();f.observer.callback([{isIntersecting:true}]);f.card.isConnected=false;f.step(0);assert.equal(f.frames.length,0);
});
