const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');const source=fs.readFileSync(path.join(__dirname,'../js/project-plan.js'),'utf8');
const today=new Date(),iso=today.toISOString().slice(0,10),yesterday=new Date(today.getTime()-86400000).toISOString().slice(0,10);
const seed=[
 {id:'P-old',name:'Old project',nameAr:'أبو ظهير',client:'Customer A',clientAr:'العميل الأول',manager:'Ahmed 0551234567',type:'HNG',contractNo:'26-12-49',contractValue:700,status:'active',progress:10,startDate:'2000-01-01',duration:1,phases:[]},
 {id:'P-done',name:'Completed tank',nameAr:'خزان مكتمل',type:'FDT',contractNo:'26-12-50',contractValue:900,status:'completed',progress:100,startDate:iso,duration:30,phases:[]},
 {id:'P-new',name:'Newest tank',nameAr:'خزان جديد',type:'FDT',manager:'Omar',contractValue:100,status:'active',progress:50,startDate:iso,duration:60,phases:[]},
 {id:'P-hold',name:'On hold',nameAr:'مشروع معلق',type:'HNG',contractValue:600,status:'onHold',progress:80,startDate:yesterday,duration:10,phases:[]},
 {id:'P-cancel',name:'Cancelled',nameAr:'مشروع ملغي',type:'HNG',contractValue:1500,status:'cancelled',progress:0,startDate:iso,duration:2,phases:[]}
];
function fixture(saved={},store=new Map()){
 for(const [key,v]of Object.entries(saved))store.set('stockflow.projectPlan.v1:'+key,JSON.stringify(v));
 const c={lang:'ar',currentPage:'projects',currentProjectTab:'plan',projPlanStatus:'all',projPlanType:'all',projPlanPeriod:'all',projects:structuredClone(seed),profileData:{email:'one@test'},Date,Intl,STR:{ar:{projects:{client:'العميل',manager:'المدير'}},en:{projects:{client:'Customer',manager:'Manager'}}},document:{addEventListener(){},getElementById(){return null;},querySelector(){return null;}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},escapeHtml:v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x])),ptName:ph=>ph.nameAr||ph.name||'',ptSummary:ph=>({progress:ph.progress||0}),syncProjects(){throw Error('Presentation must not write project data');}};
 vm.createContext(c);for(const name of ['getProjStatusLabel','getProjStatusClass','calcEndDate','calcDaysRemaining','planPeriodOptions','planTypeOptions','projectPlanDate','projectMatchesPlanPeriod','projectMatchesPeriod','renderProjectPlanCard']){const a=app.indexOf('function '+name+'('),b=app.indexOf('\nfunction ',a+10);assert(a>=0,name);vm.runInContext(app.slice(a,b),c);}
 vm.runInContext(source,c);return {c,api:c.ProjectPlan,store};
}
const ids=f=>Array.from(f.api.getItems(),o=>o.p.id);
test('default excludes closed projects and all view operations leave records untouched',()=>{
 const f=fixture(),before=JSON.stringify(f.c.projects);assert.deepEqual(ids(f),['P-new','P-hold','P-old']);
 for(const v of ['grid','board','table']){f.api.setView(v);const html=f.api.render();assert(!html.includes('data-pp-select="manager"'));assert(!html.includes('data-pp-select="group"'));assert(html.includes('openProjectDetail('));}
 assert.equal(JSON.stringify(f.c.projects),before);
});
test('search normalizes Arabic and digits, supports multiple terms and reveals matching closed projects',()=>{
 const f=fixture();for(const q of ['ابو ظهير','أَبُـو','٢٦-١٢-٤٩','Ahmed 055123','P-old']){f.api.search(q);assert.deepEqual(ids(f),['P-old'],q);}
 f.api.search('خزان مكتمل');assert.deepEqual(ids(f),['P-done']);f.api.search('خزان Ahmed');assert.equal(ids(f).length,0);
});
test('filters combine and original project indices remain correct after sorting',()=>{
 const f=fixture();f.api.setFilter('type','FDT');assert.deepEqual(ids(f),['P-new']);
 f.api.setFilter('status','completed');assert.deepEqual(ids(f),['P-done']);assert.equal(f.api.getItems()[0].idx,1);
 f.api.reset();f.api.setFilter('period','month');assert(!ids(f).includes('P-old'));assert(ids(f).includes('P-new'));
});
test('all sort choices work, including overdue before projects without overdue dates',()=>{
 const f=fixture();for(const [sort,expected]of [['new','P-new'],['late','P-old'],['val','P-old'],['prog','P-hold'],['manual','P-old']]){f.api.setSort(sort);assert.equal(ids(f)[0],expected,sort);}
});
test('pins create a leading group once and still respect search and filters',()=>{
 const f=fixture();f.api.togglePin('P-old');f.api.togglePin('P-hold');let g=f.api.groups(f.api.getItems());assert.equal(g[0].key,'pin');assert.deepEqual(Array.from(g[0].items,x=>x.p.id),['P-hold','P-old']);
 assert.equal(g.reduce((n,x)=>n+x.items.length,0),3);f.api.setFilter('type','FDT');g=f.api.groups(f.api.getItems());assert(!g.some(x=>x.key==='pin'));f.api.reset();assert(f.api.cardPin(f.c.projects[0]).includes('aria-pressed="true"'));
});
test('preferences persist per user while search and filters are not stored',()=>{
 const f=fixture();f.api.setView('table');f.api.togglePin('P-old');f.api.setSort('val');f.api.toggleGroup('grid:active');f.api.search('Ahmed');
 const saved=JSON.parse(f.store.get('stockflow.projectPlan.v1:one@test'));assert(!('query'in saved));assert(!('status'in saved));
 const next=fixture({},f.store);assert(next.api.render().includes('pp-table-wrap'));assert(next.api.cardPin(next.c.projects[0]).includes('aria-pressed="true"'));
 next.c.profileData.email='two@test';assert(next.api.render().includes('pp-layout-grid'));assert(next.api.cardPin(next.c.projects[0]).includes('aria-pressed="false"'));
});
test('corrupt preferences and unavailable storage do not prevent rendering',()=>{
 const f=fixture({'one@test':{view:'bad',pins:'bad',collapsed:['bad'],sort:'bad'}});assert(f.api.render().includes('pp-layout-grid'));
 const g=fixture();g.c.localStorage.getItem=()=>{throw Error('blocked')};g.c.localStorage.setItem=()=>{throw Error('blocked')};g.api.togglePin('P-old');assert(g.api.render().includes('pp-layout-grid'));
});
test('collapsed sections have accessible controls and remove their content from keyboard navigation',()=>{
 const f=fixture();f.api.toggleGroup('grid:active');const html=f.api.render();assert(html.includes('aria-controls="pp-grid-active"'));assert(html.includes('id="pp-grid-active" inert'));f.api.toggleGroup('grid:active');assert(!f.api.render().includes('id="pp-grid-active" inert'));
});
test('manual dragging is available only in the unfiltered card view',()=>{
 const f=fixture();assert.equal(f.api.canDrag(),false);f.api.setSort('manual');assert.equal(f.api.canDrag(),true);f.api.search('P');assert.equal(f.api.canDrag(),false);f.api.reset();f.api.setView('board');assert.equal(f.api.canDrag(),false);
});
test('English toolbar, table and original detail targets render with stable references',()=>{
 const f=fixture();f.c.lang='en';f.api.setView('table');f.api.setSort('val');const html=f.api.render();assert(html.includes('Search automation plan'));assert(html.includes('data-project-index="0" onclick="openProjectDetail(0)"'));assert(html.includes('Unpin')===false);assert(!/[\u0600-\u06ff]/.test(html));
});
test('status, type and period share the filter row; the sort picker is removed',()=>{
 const f=fixture({'one@test':{sort:'val'}});const html=f.api.render();
 assert(html.includes('pp-control-row pp-filter-row'));assert(html.includes('pp-segment pp-types'));assert(html.includes('data-pp-select="period"'));assert(!html.includes('data-pp-select="sort"'));assert.equal(ids(f)[0],'P-new');
});
test('collapse updates the existing section in place and remains correct during rapid toggles',()=>{
 const f=fixture(),classes=new Set(),attrs={},delays=[];
 const cards=Array.from({length:20},()=>({style:{setProperty:(key,value)=>delays.push([key,value])}}));
 const section={classList:{toggle:(key,on)=>on?classes.add(key):classes.delete(key),add:key=>classes.add(key),remove:key=>classes.delete(key)},querySelector:()=>({setAttribute:(key,value)=>attrs[key]=value}),querySelectorAll:()=>cards,offsetHeight:220};
 const body={inert:false,closest:()=>section};
 f.c.document.getElementById=id=>{if(id==='pp-grid-active')return body;throw Error('Unrelated content must not be replaced');};
 const before=JSON.stringify(f.c.projects);
 for(let i=0;i<6;i++){
  f.api.toggleGroup('grid:active');const closed=i%2===0;
  assert.equal(body.inert,closed);assert.equal(classes.has('is-collapsed'),closed);assert.equal(attrs['aria-expanded'],String(!closed));assert.equal(classes.has('pp-reveal'),i>0);
 }
 assert.equal(delays.length,60);assert.equal(delays[19][1],14);assert.equal(JSON.stringify(f.c.projects),before);
});
