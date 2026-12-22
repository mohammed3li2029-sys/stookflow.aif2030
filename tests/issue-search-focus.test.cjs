const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('js/app.js','utf8');
function fixture(){
 let task=null,input;const document={activeElement:null,getElementById:()=>input};
 const make=()=>({value:'',isConnected:true,selectionStart:0,selectionEnd:0,selectionDirection:'none',focus(){document.activeElement=this;},setSelectionRange(a,b,d){this.selectionStart=a;this.selectionEnd=b;this.selectionDirection=d;}});
 const ctx={document,currentPage:'issues',setTimeout:f=>(task=f,1),clearTimeout:()=>{task=null;},navigate(){const value=input.value;input.isConnected=false;input=make();input.value=value;document.activeElement=null;ctx.bindIssueSearch(input);}};
 vm.createContext(ctx);vm.runInContext("let reqSearchValue='';"+src.slice(src.indexOf('function bindIssueSearch('),src.indexOf('function issueSearchText(')),ctx);
 input=make();input.focus();ctx.bindIssueSearch(input);
 return {ctx,document,get input(){return input;},flush(){const f=task;task=null;if(f)f();}};
}
test('successive searches keep keyboard focus and the caret including mid-text edits',()=>{
 const f=fixture();for(const value of ['1','12','123']){f.input.value=value;f.input.selectionStart=f.input.selectionEnd=value.length;f.input.oninput({});f.flush();assert.equal(f.document.activeElement,f.input);assert.equal(f.input.selectionStart,value.length);assert.equal(f.input.value,value);}
 f.input.selectionStart=1;f.input.selectionEnd=2;f.input.selectionDirection='backward';f.input.oninput({});f.flush();assert.equal(f.input.selectionStart,1);assert.equal(f.input.selectionEnd,2);assert.equal(f.input.selectionDirection,'backward');
});
test('pending searches do not steal focus and do not navigate after leaving the page',()=>{
 const f=fixture();f.input.oninput({});f.document.activeElement={};f.flush();assert.equal(f.document.activeElement,null);
 const before=f.input;f.input.oninput({});f.ctx.currentPage='projects';f.flush();assert.equal(f.input,before);
 f.ctx.currentPage='issues';f.input.oninput({});f.input.isConnected=false;f.flush();assert.equal(f.input,before);
});
test('composition waits until text entry is complete',()=>{
 const f=fixture(),before=f.input;f.input.oninput({isComposing:true});f.flush();assert.equal(f.input,before);f.input.oncompositionend();f.flush();assert.notEqual(f.input,before);assert.equal(f.document.activeElement,f.input);
});
