const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
const code=source.slice(source.indexOf('function salesStatusCellCounts('),source.indexOf('function renderSalesDashboard('));
function context(extra={}){const ctx={lang:'en',salesDashEsc:s=>String(s),salesDashCompact:n=>String(n||0),RYAL:'SAR',...extra};vm.createContext(ctx);vm.runInContext(code,ctx);return ctx;}
const rows=counts=>counts.map((count,index)=>({label:['Sent','Under review','Contracted'][index],list:Array(count).fill({}),value:count*100}));
test('100 status cells represent the real distribution even when percentages need rounding',()=>{
  const ctx=context();assert.deepEqual([...ctx.salesStatusCellCounts(rows([1,1,1]))],[34,33,33]);
  for(const counts of [[46,32,22],[0,2,1],[1,0,0]]){
    const allocations=[...ctx.salesStatusCellCounts(rows(counts))];assert.equal(allocations.reduce((a,b)=>a+b,0),100);
    counts.forEach((count,index)=>{if(!count)assert.equal(allocations[index],0);});
  }
  const markup=ctx.renderSalesStatusCard(rows([2,1,0]),3);assert.equal((markup.match(/class="sd-waffle-cell/g)||[]).length,100);assert.match(markup,/Sent: 2 \(67%\)/);
  const empty=ctx.renderSalesStatusCard(rows([0,0,0]),0);assert.equal((empty.match(/sd-waffle-cell empty/g)||[]).length,100);assert.doesNotMatch(empty,/NaN|Infinity/);
});
test('waffle squares animate only when the card appears and respect reduced motion',()=>{
  const classes=new Set();let observer;
  const card={isConnected:true,classList:{add:value=>classes.add(value)}};
  const ctx=context({document:{querySelector:()=>card},window:{matchMedia:()=>({matches:false})},IntersectionObserver:class{constructor(callback){this.callback=callback;observer=this;}observe(){}disconnect(){}}});
  ctx.initSalesStatusAnimation();assert.ok(classes.has('sd-waffle-pending'));assert.ok(!classes.has('sd-waffle-visible'));
  observer.callback([{isIntersecting:false}]);assert.ok(!classes.has('sd-waffle-visible'));
  observer.callback([{isIntersecting:true}]);assert.ok(classes.has('sd-waffle-visible'));
  classes.clear();ctx.window.matchMedia=()=>({matches:true});ctx.initSalesStatusAnimation();assert.equal(classes.size,0);
});
