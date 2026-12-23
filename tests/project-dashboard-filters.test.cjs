const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('js/app.js','utf8');
function code(name){const start=source.indexOf('function '+name+'(');return source.slice(start,source.indexOf('\n}',start)+2);}
function fixture(){
 const ctx={projects:[],lang:'en',theme:'light',STR:{en:{projects:{activeProjects:'Active',completedProjects:'Completed',overdueProjects:'Overdue',totalProjectsValue:'Value',upcomingDeadlines:'Deadlines',overdueList:'Late',daysRemaining:'days'}}},ICONS:{},
 statCard:(icon,color,bg,label,value)=>'<kpi>'+label+'='+value+'</kpi>',
 projectPaymentInstallments:p=>p||[],projectPaymentPaid:p=>p.paid,calcEndDate:()=> '2099-01-01',calcDaysRemaining:()=>100,
 getProjStatusClass:()=>'',getProjStatusLabel:s=>s,renderProjectPhaseTimeline:rows=>(ctx.timeline=rows,''),
 document:{getElementById:()=>ctx.canvas},Chart:class{constructor(canvas,options){ctx.chart=options;}}};
 vm.createContext(ctx);vm.runInContext("let projDashboardStatus='all',projDashboardPeriod='all',projDashboardType='all';"+['dashboardFilteredProjects','projectMatchesPeriod','projectPlanDate','renderProjectsDashboard','mountProjectsChart'].map(code).join('\n'),ctx);
 const now=new Date(),date=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
 ctx.projects=[
 {id:'A',name:'Alpha',type:'HNG',status:'active',startDate:date,contractValue:100,progress:10,paymentPlan:[{paid:30}]},
 {id:'B',name:'Beta',type:'FDT',status:'completed',startDate:date,contractValue:200,progress:100,paymentPlan:[{paid:100}]},
 {id:'C',name:'Gamma',type:'HNG',status:'active',startDate:'2001-01-01',contractValue:300,progress:40,paymentPlan:[]}];
 return ctx;
}
test('dashboard combines status, period and type and updates counts, values and project links',()=>{
 const c=fixture();vm.runInContext("projDashboardStatus='active';projDashboardPeriod='month';projDashboardType='HNG'",c);
 const html=c.renderProjectsDashboard();assert.match(html,/Total Projects=1/);assert.match(html,/Value=SAR 100/);assert.match(html,/Total collected=SAR 30.00/);assert.ok(!html.includes('Beta'));assert.ok(!html.includes('Gamma'));assert.equal(c.timeline[0].id,'A');
 vm.runInContext("projDashboardPeriod='all'",c);const all=c.renderProjectsDashboard();assert.match(all,/Total Projects=2/);assert.match(all,/openProjectDetail\(2\)/);
 c.canvas={};c.mountProjectsChart();assert.deepEqual(Array.from(c.chart.data.labels),['Alpha','Gamma']);
});
test('no matches renders zero cards and no timeline projects; clearing filters restores all',()=>{
 const c=fixture();vm.runInContext("projDashboardStatus='completed';projDashboardType='HNG'",c);
 const html=c.renderProjectsDashboard();assert.match(html,/Total Projects=0/);assert.match(html,/Value=SAR 0/);assert.equal(c.timeline.length,0);
 vm.runInContext("projDashboardStatus=projDashboardType='all'",c);assert.match(c.renderProjectsDashboard(),/Total Projects=3/);
});
