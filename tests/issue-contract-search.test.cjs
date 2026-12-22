const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('js/app.js','utf8');
function fixture(){
 const ctx={projects:[{id:7,contractNo:'AIF-26/123',name:'Workshop',nameAr:'ورشة',client:'Customer'}],reqsData:[
 {id:'REQ-1',project:'7',item:'Beam',itemAr:'كمرة',qty:4,date:'2026-01-02',status:'approved'},
 {id:'REQ-2',project:7,item:'Plate',qty:2,date:'2026-02-02',status:'approved'},
 {id:'REQ-3',project:'deleted',projectContractNo:'AIF-26/123',item:'Bolts',qty:8,date:'2026-03-02',status:'approved'},
 {id:'REQ-4',project:'other',projectContractNo:'OTHER-9',item:'Pipe',qty:1,date:'2026-03-02',status:'approved'}],
 lang:'en',quoteDateStart:'',quoteDateEnd:'',STR:{en:{issues:{},sel:{}}},ICONS:{},sortState:{req:'default'},LSORT:{},selState:{req:new Set()},selMode:{req:false},
 escapeHtml:v=>String(v??''),statCard:()=>'',liquidSortHTMLDefs:()=>'',liquidSortHTML:()=>'',quoteDateRangePickerHTML:()=>'',dwHtml:()=>'',
 quoteMatchesDateRange:r=>(!ctx.quoteDateStart||r.date>=ctx.quoteDateStart)&&(!ctx.quoteDateEnd||r.date<=ctx.quoteDateEnd),
 pgWindow:(key,rows,sig)=>{ctx.signature=sig;return rows;}};
 vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf("let reqSearchValue=''"),source.lastIndexOf('/* ===',source.indexOf('PAGE RENDER: MOVEMENTS'))),ctx);return ctx;
}
test('contract lookup includes requests without contract snapshots and deleted projects',()=>{
 const c=fixture();for(const query of ['AIF-26/123','aif ٢٦ / ١٢٣','AIF–۲۶–۱۲۳']){
  const matches=c.reqsData.filter(r=>c.issueMatchesSearch(r,query));assert.deepEqual(matches.map(r=>r.id),['REQ-1','REQ-2','REQ-3']);
 }
 assert.equal(c.issueMatchesSearch(c.reqsData[0],'كمرة'),true);
 assert.equal(c.issueMatchesSearch(c.reqsData[1],'Customer'),true);
 assert.equal(c.issueMatchesSearch(c.reqsData[3],'---'),false);
});
test('contract changes are searchable while historical snapshots remain available',()=>{
 const c=fixture();c.reqsData[0].projectContractNo='OLD-12';
 assert.equal(c.issueMatchesSearch(c.reqsData[0],'OLD12'),true);
 c.projects[0].contractNo='NEW-13';assert.equal(c.issueMatchesSearch(c.reqsData[0],'NEW13'),true);
 assert.equal(c.issueProjectContext(c.reqsData[0]).contractNo,'NEW-13');
});
test('render returns all matching rows and resets pagination for search and date changes',()=>{
 const c=fixture();vm.runInContext("reqSearchValue='AIF-26/123'",c);let html=c.renderIssues();
 for(const id of ['REQ-1','REQ-2','REQ-3'])assert.ok(html.includes(id));assert.ok(!html.includes('REQ-4'));assert.match(html,/Contract: AIF-26\/123/);
 const first=c.signature;vm.runInContext("reqSearchValue='Beam'",c);c.renderIssues();assert.notEqual(c.signature,first);
 c.quoteDateStart='2026-02-01';vm.runInContext("reqSearchValue='AIF-26/123'",c);html=c.renderIssues();assert.ok(!html.includes('REQ-1'));assert.ok(html.includes('REQ-2'));
});

