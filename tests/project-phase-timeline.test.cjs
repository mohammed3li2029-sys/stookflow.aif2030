const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('js/app.js','utf8');
function context(){const ctx={lang:'en',projects:[],STR:{en:{projects:{phase:'Phase',phaseNotStarted:'Not started',noData:'No projects',noPhases:'No phases'}}},
 escapeHtml:v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),getPhaseLabel:id=>id,getPhaseStatusLabel:s=>s,getPhaseProgressFromStatus:s=>s==='completed'?100:0};
 vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('function phaseDateToIso('),source.indexOf('function updatePhaseDateField(')),ctx);
 vm.runInContext(source.slice(source.indexOf("let dashboardPhaseProjectId="),source.indexOf('function renderProjectsDashboard(')),ctx);return ctx;}
test('phase timeline accepts both stored date formats and excludes incomplete, invalid and reversed dates',()=>{
 const ctx=context(),data=ctx.projectPhaseTimelineData({phases:[{start:'2026-03-07',end:'2026-03-09'},{start:'10/03/2026',end:'10/03/2026'},{start:'2026-02-30',end:'2026-03-11'},{start:'',end:'2026-03-12'},{start:'2026-03-12',end:'2026-03-11'}]});
 assert.equal(data.span,4);assert.deepEqual(Array.from(data.rows,r=>r.scheduled),[true,true,false,false,false]);
 assert.equal(ctx.projectPhaseTimelineData({phases:[{start:'2026-03-10',end:'2026-03-10'}]}).span,1);
 assert.equal(ctx.projectPhaseTimelineData({phases:[]}).first,null);
});
test('phase card renders real dates, safe labels and a stable project id; no dates produce no invented bar',()=>{
 const ctx=context();ctx.projects=[{id:'stable-id',name:'<Project>',client:'Client',status:'active',phases:[{id:'p1',name:'<Design>',status:'completed',start:'2026-03-07',end:'2026-03-09'},{id:'p2',name:'Manufacturing',status:'notStarted',start:'',end:''}]}];
 const html=ctx.renderProjectPhaseTimeline();assert.match(html,/data-open-phase-project="stable-id"/);assert.match(html,/&lt;Design>/);assert.equal((html.match(/class="ppt-bar"/g)||[]).length,1);assert.match(html,/Dates missing or invalid/);assert.doesNotMatch(html,/NaN|Infinity/);
 ctx.projects=[];assert.match(ctx.renderProjectPhaseTimeline(),/No projects/);
 ctx.projects=[{id:'other',phases:[]}];assert.match(ctx.renderProjectPhaseTimeline(),/No phases/);
});
test('hover details include saved progress, owner and localized notes; week zoom expands the schedule',()=>{
 const ctx=context();ctx.projects=[{id:'p',phases:[{id:'design',status:'inProgress',progress:60,resp:'Omar Hassan',notes:'<Review>',notesAr:'قيد المراجعة',start:'2026-03-01',end:'2026-03-20'}]}];
 const month=ctx.renderProjectPhaseTimeline();assert.match(month,/ppt-tip-template/);assert.match(month,/60%/);assert.match(month,/Responsible: Omar Hassan/);assert.match(month,/20 days/);assert.match(month,/&lt;Review>/);assert.match(month,/--ppt-track-min:560px/);
 vm.runInContext("dashboardPhaseZoom='week'",ctx);const week=ctx.renderProjectPhaseTimeline();assert.match(week,/--ppt-track-min:640px/);assert.match(week,/data-phase-zoom="week" aria-pressed="true"/);
 ctx.lang='ar';ctx.STR.ar={projects:ctx.STR.en.projects};const ar=ctx.renderProjectPhaseTimeline();assert.match(ar,/قيد المراجعة/);assert.match(ar,/المسؤول: Omar Hassan/);
});
