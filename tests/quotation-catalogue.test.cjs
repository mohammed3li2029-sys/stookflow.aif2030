const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'js/app.js'),'utf8');
const context={};
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('function quoteCatalogueCover('),source.indexOf('function openQuoteView(')),context);

test('catalogue cover follows only the first item, with a general fallback',()=>{
  for(const type of ['HNG','FDT','PTC','CPS']){
    assert.equal(context.quoteCatalogueCover({items:[{name:type},{name:'STW'}]}),type.toLowerCase());
    const markup=context.quoteCataloguePage({items:[{name:type}]});
    const imagePath=markup.match(/src="([^"]+)"/)[1];
    assert.ok(fs.existsSync(path.join(root,imagePath)));
    if(type==='HNG')assert.equal(imagePath,'assets/catalogue/hng.webp');
  }
  assert.equal(context.quoteCatalogueCover({items:[{name:'STW'},{name:'HNG'}]}),'general');
  assert.equal(context.quoteCatalogueCover({items:[]}),'general');
  assert.equal(context.quoteCatalogueCover({items:[{type:' hng '}]}),'hng');
});
test('every quotation uses the same closing artwork and local images',()=>{
  assert.match(context.quoteCataloguePage({items:[{name:'HNG'}]},true),/assets\/catalogue\/closing\.jpeg/);
  assert.match(context.quoteCataloguePage({items:[{name:'STW'}]}),/assets\/catalogue\/general\.jpeg/);
  for(const name of ['general','closing'])assert.ok(fs.existsSync(path.join(root,`assets/catalogue/${name}.jpeg`)));
});

test('printing waits for images; an image failure does not print an incomplete document',async()=>{
  let onLoad,onDecode,printed=0,toasted=0;
  const settled=new Set();
  const overlay={dataset:{},classList:{add:value=>settled.add(value)},isConnected:true,querySelectorAll:()=>[{
    complete:false,addEventListener:(type,callback)=>{if(type==='load')onLoad=callback;},
    decode:()=>new Promise(resolve=>{onDecode=resolve;})
  }]};
  const ctx={quotations:[{id:'TEST'}],lang:'en',quoteFileName:()=> 'TEST',
    document:{title:'StockFlow',getElementById:()=>overlay,fonts:{ready:Promise.resolve()}},
    window:{print:()=>printed++},setTimeout:callback=>callback(),showToast:()=>toasted++};
  vm.createContext(ctx);
  vm.runInContext(source.slice(source.indexOf('async function printQuotation('),source.indexOf('function renderInventory(')),ctx);
  const pending=ctx.printQuotation(0);
  assert.equal(printed,0);
  onLoad();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(printed,0);
  onDecode();await pending;
  assert.equal(printed,1);assert.equal(ctx.document.title,'StockFlow');
  assert.ok(settled.has('quote-print-ready'));
  overlay.querySelectorAll=()=>[{complete:true,naturalWidth:0}];
  await ctx.printQuotation(0);
  assert.equal(printed,1);assert.equal(toasted,1);
  assert.equal(overlay.dataset.printPending,undefined);
});
