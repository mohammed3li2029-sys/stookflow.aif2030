const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
const code=source.slice(source.indexOf("let salesMonthlySeries="),source.indexOf('function renderSalesDashboard('));
function context(extra={}){
  const ctx={lang:'en',RYAL:'SAR',salesDashCompact:n=>String(Math.round(n||0)),salesDashMoney:n=>String(n||0),salesDashEsc:s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),...extra};
  vm.createContext(ctx);vm.runInContext(code,ctx);return ctx;
}
test('monthly values, totals and percentage changes reflect the selected real series',()=>{
  const ctx=context(),months=[{label:'Jan',quotes:100,contracts:20},{label:'Feb',quotes:60,contracts:40},{label:'Mar',quotes:0,contracts:0}];
  const quotes=ctx.renderSalesMonthlyTrend(months);assert.match(quotes,/data-month-total="160"/);assert.match(quotes,/-40%/);assert.match(quotes,/-100%/);assert.match(quotes,/Jan: Quotations 100/);
  vm.runInContext("salesMonthlySeries='contracts'",ctx);
  const contracts=ctx.renderSalesMonthlyTrend(months);assert.match(contracts,/data-month-total="60"/);assert.match(contracts,/\+100%/);assert.match(contracts,/Jan: Contracts 20/);
  assert.equal(ctx.salesMonthlyChange(0,5),null);assert.equal(ctx.salesMonthlyChange(0,0),0);
  assert.doesNotMatch(ctx.renderSalesMonthlyTrend([{label:'Empty',quotes:0,contracts:0}]),/NaN|Infinity/);
});
test('monthly entry waits for visibility, raises the bars and stops at the exact total',()=>{
  const frames=[];let observer;
  const bar={dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;}},label={style:{}},connectors={style:{}},summary={dataset:{monthTotal:'160'},textContent:'160'};
  const plot={addEventListener(){}},scroll={addEventListener(){}},tooltip={classList:{remove(){}}};
  const card={isConnected:true,dataset:{months:'[]'},querySelector:s=>({'.sd-monthly-plot':plot,'.sd-month-tooltip':tooltip,'.sd-monthly-scroll':scroll,'[data-month-connectors]':connectors,'[data-month-total]':summary}[s]),querySelectorAll:s=>s==='[data-month-bar]'?[bar]:s==='[data-month-value]'?[label]:[]};
  const ctx=context({document:{querySelector:()=>card},window:{matchMedia:()=>({matches:false})},requestAnimationFrame:fn=>frames.push(fn),IntersectionObserver:class{constructor(callback){this.callback=callback;observer=this;}observe(){}disconnect(){}}});
  ctx.initSalesMonthlyTrend();assert.equal(frames.length,0);assert.equal(summary.textContent,'0');
  observer.callback([{isIntersecting:true}]);frames.shift()(0);frames.shift()(400);
  assert.ok(Number(summary.textContent)>0&&Number(summary.textContent)<160);assert.match(bar.attrs.transform,/scale\(1 0\./);
  frames.shift()(1300);assert.equal(summary.textContent,'160');assert.equal(connectors.style.opacity,'1');assert.equal(label.style.opacity,'1');assert.match(bar.attrs.transform,/scale\(1 1\)/);assert.equal(frames.length,0);
});
