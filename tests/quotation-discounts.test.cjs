const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
function context(extra={}){const ctx={...extra};vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('function quotationTotals('),source.indexOf('function updateQuoteTotals(')),ctx);return ctx;}
test('discount before VAT reduces the taxable amount; discount after VAT only reduces the final total',()=>{
  const ctx=context(),items=[{qty:1,price:1000}];
  assert.deepEqual({...ctx.quotationTotals(items,100,50)},{subtotal:1000,discount:100,vat:135,discountAfterTax:50,total:985});
  assert.equal(ctx.quotationTotals(items,0,50).vat,150);assert.equal(ctx.quotationTotals(items,0,50).total,1100);
  const capped=ctx.quotationTotals(items,0,9999);assert.equal(capped.discountAfterTax,1150);assert.equal(capped.total,0);
  const full=ctx.quotationTotals(items,9999,100);assert.equal(full.discount,1000);assert.equal(full.vat,0);assert.equal(full.total,0);
  assert.equal(ctx.quotationTotals(items,-10,-20).total,1150);
  assert.equal(ctx.quotationTotals([{qty:3,price:.1}]).total,.35);
});
test('legacy quotes keep their saved total and old discount behavior',()=>{
  const ctx=context(),legacy=ctx.quotationDisplayTotals({total:1035,discount:100});
  assert.equal(legacy.subtotal,1000);assert.equal(legacy.vat,135);assert.equal(legacy.discountAfterTax,0);
  const modern=ctx.quotationTotals([{qty:1,price:1000}],100,50);
  assert.deepEqual({...ctx.quotationDisplayTotals(modern)},{...modern});
});
test('saving and revising a quote retains both discounts and calculated totals',()=>{
  const fields={};const field=id=>fields[id]||(fields[id]={value:'',innerHTML:'',dataset:{},style:{}});
  field('qIdSuffix').value='TEST';field('qCustomer').value='Test customer';field('qDateTrig').dataset.value='2026-12-21';field('qDiscount').value='100';field('qDiscountAfterTax').value='50';
  const ctx=context({document:{getElementById:field,querySelectorAll:()=>[],querySelector:()=>null},quoteLines:[{name:'HNG',qty:1,price:1000}],quotations:[],editingQuoteIdx:null,editingQuoteVersion:'001',lang:'en',Q_DEFAULT_TERMS_HTML:'Terms',profileData:{name:'Creator'},getQPickValue:()=>'',quoteFileName:()=> 'TEST',quoteIsContracted:()=>false,quoteDisplayStatus:()=> 'review',quoteVersionLabel:v=>String(v||1).padStart(3,'0'),quoteVersionsOf:q=>q.versions,quoteVersionOf:q=>q,currentActorStamp:(name,at)=>({name,at}),pgReset(){},closeQuoteModal(){},showSuccessCheck(){},showToast(){},navigate(){}});
  vm.runInContext(source.slice(source.indexOf('function saveQuotation('),source.indexOf('function dwHtml(')),ctx);
  ctx.saveQuotation();assert.equal(ctx.quotations[0].total,985);assert.equal(ctx.quotations[0].discountAfterTax,50);assert.equal(ctx.quotations[0].versions[0].discountAfterTax,50);
  ctx.editingQuoteIdx=0;field('qDiscountAfterTax').value='75';ctx.saveQuotation();assert.equal(ctx.quotations.length,1);assert.equal(ctx.quotations[0].total,960);assert.equal(ctx.quotations[0].vat,135);assert.equal(ctx.quotations[0].versions[0].discountAfterTax,75);
});
