/* Automation-plan presentation preferences never write to project records. */
var ProjectPlan = (()=>{
  const ORDER=['active','onHold','completed','cancelled'];
  const icon={star:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',search:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',grid:'▦',board:'▥',table:'☰'};
  let loadedKey='',prefs,query='',sortColumn=null;
  const t=(ar,en)=>lang==='en'?en:ar;
  const esc=v=>escapeHtml(String(v??''));
  const arg=v=>esc(JSON.stringify(String(v)));
  const normalize=v=>String(v??'').toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const name=p=>lang==='en'?(p.name||p.nameAr||p.client||p.clientAr||''):(p.nameAr||p.name||p.clientAr||p.client||'');
  const type=p=>String(p.type||p.typeAr||'').trim();
  const value=p=>Number(p.contractValue)||0;
  const progress=p=>Math.max(0,Math.min(100,Number(p.progress)||0));
  const remaining=p=>calcDaysRemaining(calcEndDate(p.startDate,p.duration));
  const late=p=>p.status==='active'&&remaining(p)!==null&&remaining(p)<0;
  const money=v=>'SAR '+Number(v||0).toLocaleString('en',{maximumFractionDigits:0});
  function state(){
    const owner=typeof profileData!=='undefined'?String(profileData.email||profileData.id||'local'):'local';
    const key='stockflow.projectPlan.v1:'+owner.toLowerCase();
    if(key===loadedKey)return prefs;
    loadedKey=key;query='';sortColumn=null;
    prefs={view:'grid',sort:'new',showClosed:false,pins:[],collapsed:{'grid:completed':true,'grid:cancelled':true,'board:completed':true,'board:cancelled':true},attention:true};
    try{
      const saved=JSON.parse(localStorage.getItem(key)||'null');
      if(saved&&typeof saved==='object'){
        if(['grid','board','table'].includes(saved.view))prefs.view=saved.view;

        for(const k of ['showClosed','attention'])if(typeof saved[k]==='boolean')prefs[k]=saved[k];
        if(Array.isArray(saved.pins))prefs.pins=[...new Set(saved.pins.filter(x=>typeof x==='string'))];
        if(saved.collapsed&&typeof saved.collapsed==='object')for(const mode of ['grid','board'])for(const key of ['pin',...ORDER])if(typeof saved.collapsed[mode+':'+key]==='boolean')prefs.collapsed[mode+':'+key]=saved.collapsed[mode+':'+key];
      }
    }catch{}
    return prefs;
  }
  function save(){try{localStorage.setItem(loadedKey,JSON.stringify(prefs));}catch{}}
  const pinned=p=>state().pins.includes(String(p.id));
  function base(p,skip){
    const words=normalize(query).trim().split(/\s+/).filter(Boolean);
    const text=normalize([p.id,p.name,p.nameAr,p.client,p.clientAr,p.contractNo,p.manager,p.phone,p.contactPhone,p.location,p.locationAr,type(p),getProjStatusLabel(p.status)].join(' '));
    return words.every(w=>text.includes(w))&&(skip==='type'||projPlanType==='all'||type(p)===projPlanType)&&projectMatchesPlanPeriod(p);
  }
  function compare(a,b){
    let result=0;const A=a.p,B=b.p,locale=lang==='en'?'en':'ar';
    const getters={name:p=>name(p),id:p=>String(p.id),type,status:p=>ORDER.indexOf(p.status),progress,remaining:p=>remaining(p)??Infinity,value,manager:p=>String(p.manager||'')};
    if(state().view==='table'&&sortColumn){const get=getters[sortColumn.key],x=get(A),y=get(B);result=(typeof x==='string'?x.localeCompare(y,locale):x-y)*sortColumn.direction;}
    else switch(state().sort){
      case 'late':result=(late(A)?remaining(A):Infinity)-(late(B)?remaining(B):Infinity);break;
      case 'val':result=value(B)-value(A);break;
      case 'prog':result=progress(B)-progress(A);break;
      case 'name':result=name(A).localeCompare(name(B),locale);break;
      case 'new':result=(projectPlanDate(B)?.getTime()||0)-(projectPlanDate(A)?.getTime()||0);break;
    }
    return Number.isNaN(result)||result===0?a.idx-b.idx:result;
  }
  function getItems(){
    const s=state(),includeClosed=s.view==='board'||s.showClosed||query.trim()||projPlanStatus!=='all';
    return projects.map((p,idx)=>({p,idx})).filter(({p})=>base(p)&&(projPlanStatus==='all'||p.status===projPlanStatus)&&(includeClosed||!['completed','cancelled'].includes(p.status))).sort(compare);
  }
  function groups(list,empty=false){
    const pins=list.filter(o=>pinned(o.p)),rest=list.filter(o=>!pinned(o.p));
    const result=pins.length?[{key:'pin',label:t('المثبّتة','Pinned'),items:pins}]:[];
    for(const status of [...ORDER,...new Set(rest.map(o=>o.p.status).filter(s=>!ORDER.includes(s)))]){
      const items=rest.filter(o=>o.p.status===status);
      if(items.length||empty&&ORDER.includes(status))result.push({key:status,label:getProjStatusLabel(status),items});
    }
    return result;
  }
  function cardPin(p){
    const on=pinned(p),label=on?t('إلغاء تثبيت المشروع','Unpin project'):t('تثبيت المشروع','Pin project');
    return `<button type="button" class="pp-pin${on?' is-pinned':''}" draggable="false" aria-pressed="${on}" aria-label="${label}" title="${label}" onpointerdown="event.stopPropagation()" ondragstart="event.preventDefault();event.stopPropagation()" onclick="ProjectPlan.togglePin(${arg(p.id)},event)">${icon.star}</button>`;
  }
  function canDrag(){return state().view==='grid'&&prefs.sort==='manual'&&!query.trim()&&projPlanStatus==='all'&&projPlanType==='all'&&projPlanPeriod==='all';}
  function section(g,mode){
    const key=mode+':'+g.key,closed=!!prefs.collapsed[key],id='pp-'+mode+'-'+g.key;
    return `<section class="pp-section pp-${mode}${closed?' is-collapsed':''}" data-group="${esc(g.key)}"><button type="button" class="pp-section-heading" data-pp-collapse="${esc(key)}" aria-expanded="${!closed}" aria-controls="${id}"><span class="pp-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="pp-dot pp-dot-${esc(g.key)}"></span><b>${esc(g.label)}</b><span class="pp-group-count">${g.items.length}</span><span class="pp-group-value">${money(g.items.reduce((n,o)=>n+value(o.p),0))}</span></button><div class="pp-section-body" id="${id}" ${closed?'inert':''}><div><div class="pp-cards">${g.items.map(({p,idx})=>renderProjectPlanCard(p,idx,canDrag())).join('')||`<div class="pp-no-group">${t('لا توجد مشاريع','No projects')}</div>`}</div></div></div></section>`;
  }
  function table(list){
    const titles=[['id',t('الرقم','Reference')],['name',t('المشروع / العميل','Project / Customer')],['type',t('النوع','Type')],['status',t('الحالة','Status')],['phase',t('المرحلة الحالية','Current phase')],['progress',t('الإنجاز','Progress')],['remaining',t('المدة','Time remaining')],['value',t('القيمة','Value')],['manager',t('المدير / التواصل','Manager / Contact')]];
    const rows=groups(list).map(g=>`<tr class="pp-table-group"><th colspan="10" scope="colgroup">${esc(g.label)} · ${g.items.length}</th></tr>`+g.items.map(({p,idx})=>{
      const r=remaining(p),ph=(p.phases||[]).find(ph=>ptSummary(ph).progress<100),days=p.status==='completed'?t('اكتمل','Completed'):r===null?'—':r<0?t(`تأخر ${-r} يوم`,`${-r}d overdue`):t(`متبقي ${r} يوم`,`${r}d left`);
      return `<tr tabindex="0" data-project-index="${idx}" onclick="openProjectDetail(${idx})"><td>${cardPin(p)}</td><td dir="ltr">${esc(p.id)}</td><td class="pp-table-name">${esc(name(p))}<small>${t('عقد','Contract')} <bdi dir="ltr">${esc(p.contractNo||'—')}</bdi></small></td><td><span class="pp-type-code">${esc(type(p)||'—')}</span></td><td><span class="pill ${getProjStatusClass(p.status)}">${getProjStatusLabel(p.status)}</span></td><td>${esc(ph?ptName(ph):(p.phases?.length?t('مكتمل','Completed'):'—'))}</td><td><div class="pp-table-progress"><b>${progress(p)}%</b><span><i style="width:${progress(p)}%"></i></span></div></td><td class="${late(p)?'pp-overdue':''}">${days}</td><td dir="ltr">${money(value(p))}</td><td>${esc(p.manager||'—')}</td></tr>`;
    }).join('')).join('');
    return `<div class="pp-table-wrap"><table class="pp-table"><thead><tr><th scope="col">${t('تثبيت','Pin')}</th>${titles.map(([key,label])=>`<th scope="col" ${key==='phase'?'':`aria-sort="${sortColumn?.key===key?(sortColumn.direction===1?'ascending':'descending'):'none'}"`}>${key==='phase'?label:`<button type="button" data-pp-sort-column="${key}">${label} ${sortColumn?.key===key?(sortColumn.direction===1?'▲':'▼'):'↕'}</button>`}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function controls(){
    const s=state(),context=projects.filter(p=>base(p)),count=status=>context.filter(p=>status==='all'||p.status===status).length;
    const button=(action,value,label,on,extra='')=>`<button type="button" data-pp-${action}="${esc(value)}" class="${on?'is-active':''}" aria-pressed="${on}" ${extra}>${label}</button>`;
    const filtered=query.trim()||projPlanStatus!=='all'||projPlanType!=='all'||projPlanPeriod!=='all';
    return `<div class="pp-control-row pp-filter-row"><div class="pp-segment pp-statuses" role="group" aria-label="${t('حالة المشروع','Project status')}">${[['all',t('جميع المشاريع','All projects')],...ORDER.map(k=>[k,getProjStatusLabel(k)])].map(([v,l])=>button('status',v,`${esc(l)} <i>${count(v)}</i>`,projPlanStatus===v)).join('')}</div><span class="pp-filter-divider" aria-hidden="true"></span><div class="pp-segment pp-types" role="group" aria-label="${t('نوع المشروع','Project type')}">${planTypeOptions().map(([v,l])=>button('type',v,`${esc(l)} <i>${projects.filter(p=>base(p,'type')&&(v==='all'||type(p)===v)).length}</i>`,projPlanType===v)).join('')}</div><label class="pp-period"><span>${t('الفترة','Period')}</span><select data-pp-select="period" aria-label="${t('الفترة','Period')}">${planPeriodOptions().map(([v,l])=>`<option value="${v}"${v===projPlanPeriod?' selected':''}>${l}</option>`).join('')}</select></label></div><div class="pp-control-row pp-options-row"><span class="pp-count">${getItems().length} ${t('من','of')} ${projects.length} ${t('مشروع','projects')}</span><div>${s.view==='board'?'':`<button type="button" class="pp-closed-toggle" data-pp-action="closed" role="switch" aria-checked="${s.showClosed||!!query.trim()||projPlanStatus!=='all'}"><span></span>${t('إظهار المكتملة والملغية','Show completed and cancelled')}</button>`}<button type="button" class="pp-link" data-pp-action="reset" ${filtered?'':'hidden'}>${t('مسح الفلاتر','Clear filters')}</button></div><div class="pp-segment pp-view-modes" role="group" aria-label="${t('طريقة العرض','View mode')}">${[['grid',t('بطاقات','Cards')],['board',t('لوحة','Board')],['table',t('جدول','Table')]].map(([v,l])=>button('view',v,`<span aria-hidden="true">${icon[v]}</span>${l}`,s.view===v)).join('')}</div></div>`;
  }

  function results(){
    const s=state(),list=getItems(),lateItems=projects.map((p,idx)=>({p,idx})).filter(({p})=>base(p)&&late(p)).sort((a,b)=>remaining(a.p)-remaining(b.p));
    let html='';
    if(lateItems.length&&!query.trim()&&s.view!=='board'&&['all','active'].includes(projPlanStatus))html=`<section class="pp-attention"><div class="pp-attention-heading"><b>${t('تحتاج متابعتك','Needs your attention')} <span>${lateItems.length}</span></b><button type="button" class="pp-link" data-pp-action="attention" aria-expanded="${s.attention}">${s.attention?t('إخفاء','Hide'):t('إظهار','Show')}</button></div>${s.attention?`<div class="pp-attention-list">${lateItems.slice(0,12).map(({p,idx})=>`<button type="button" onclick="openProjectDetail(${idx})"><b>${esc(name(p))}</b><span><bdi dir="ltr">${esc(p.id)}</bdi><strong>${t(`تأخر ${-remaining(p)} يوم`,`${-remaining(p)}d overdue`)}</strong></span></button>`).join('')}</div>`:''}</section>`;
    if(!list.length)html+=`<div class="pp-empty"><b>${t('لا توجد مشاريع مطابقة','No matching projects')}</b><p>${t('جرّب تغيير البحث أو مسح الفلاتر.','Try another search or clear the filters.')}</p><button type="button" class="btn" data-pp-action="reset">${t('مسح الفلاتر','Clear filters')}</button></div>`;
    else if(s.view==='table')html+=table(list);
    else html+=`<div id="planGrid" class="pp-layout pp-layout-${s.view}">${groups(list,s.view==='board').map(g=>section(g,s.view)).join('')}</div>`;
    if(s.view!=='board'&&!s.showClosed&&!query.trim()&&projPlanStatus==='all'){
      const hidden=projects.filter(p=>base(p)&&['completed','cancelled'].includes(p.status)).length;
      if(hidden)html+=`<div class="pp-hidden-closed">${hidden} ${t('مشروع مكتمل/ملغي مخفي','completed/cancelled projects hidden')} <button type="button" class="pp-link" data-pp-action="closed">${t('عرضها','Show them')}</button></div>`;
    }
    return html;
  }
  function render(){state();return `<div id="projectPlanView" class="pp-hub"><div class="pp-toolbar"><div class="pp-search-row"><label class="pp-search">${icon.search}<input id="projPlanSearch" type="search" value="${esc(query)}" placeholder="${t('ابحث بالعميل، رقم المشروع، العقد، المدير أو الجوال…','Search customer, project, contract, manager or mobile…')}" aria-label="${t('بحث في خطة الأتمتة','Search automation plan')}" autocomplete="off"><kbd>/</kbd></label><button type="button" class="pp-link" data-pp-action="clear-search" ${query?'':'hidden'}>${t('مسح البحث','Clear search')}</button></div><div id="ppControls">${controls()}</div></div><div id="ppResults">${results()}</div></div>`;}
  function refresh(){const root=document.getElementById('projectPlanView');if(!root)return;state();root.querySelector('#ppControls').innerHTML=controls();root.querySelector('#ppResults').innerHTML=results();root.querySelector('[data-pp-action="clear-search"]').hidden=!query;bind();}
  function setFilter(key,v){state();if(key==='status')projPlanStatus=v;else if(key==='type')projPlanType=v;else if(key==='period')projPlanPeriod=v;refresh();}
  function setView(v){state();if(!['grid','board','table'].includes(v))return;prefs.view=v;save();refresh();}
  function setSort(v){state();if(!['new','late','val','prog','name','manual'].includes(v))return;prefs.sort=v;sortColumn=null;save();refresh();}
  function search(v){state();query=String(v);refresh();}
  function reset(){state();query='';projPlanStatus=projPlanPeriod=projPlanType='all';const input=document.getElementById('projPlanSearch');if(input)input.value='';refresh();}
  function togglePin(id,event){event?.stopPropagation();state();id=String(id);if(!projects.some(p=>String(p.id)===id))return;prefs.pins=prefs.pins.includes(id)?prefs.pins.filter(x=>x!==id):[...prefs.pins,id];save();refresh();}
  function toggleGroup(key){
    state();if(!/^(grid|board):(pin|active|onHold|completed|cancelled)$/.test(key))return;
    const closed=!prefs.collapsed[key];prefs.collapsed[key]=closed;save();
    // Keep the same section and cards mounted so CSS can interpolate both ways.
    const body=document.getElementById('pp-'+key.replace(':','-')),section=body?.closest('.pp-section');
    if(!section)return;
    const heading=section.querySelector('[data-pp-collapse]');
    section.classList.toggle('is-collapsed',closed);
    body.inert=closed;heading?.setAttribute('aria-expanded',String(!closed));
    if(!closed){
      // Retain the completed reveal while closing: removing it replays the
      // app-wide card entrance animation and makes cards disappear at once.
      section.classList.remove('pp-reveal');
      section.querySelectorAll('.pp-project-card').forEach((card,i)=>card.style.setProperty('--pp-card-index',Math.min(i,14)));
      // Commit the collapsed/previous animation state before starting a new reveal.
      void section.offsetHeight;
      section.classList.add('pp-reveal');
    }
  }
  function bind(){
    const root=document.getElementById('projectPlanView');if(!root)return;
    root.onclick=e=>{
      const b=e.target.closest('button');if(!b||!root.contains(b))return;
      for(const key of ['status','type'])if(b.hasAttribute('data-pp-'+key)){setFilter(key,b.getAttribute('data-pp-'+key));return;}
      if(b.hasAttribute('data-pp-view'))return setView(b.dataset.ppView);
      if(b.hasAttribute('data-pp-collapse'))return toggleGroup(b.dataset.ppCollapse);
      if(b.hasAttribute('data-pp-sort-column')){const key=b.dataset.ppSortColumn;sortColumn={key,direction:sortColumn?.key===key?-sortColumn.direction:1};return refresh();}
      switch(b.dataset.ppAction){
        case 'clear-search':search('');root.querySelector('#projPlanSearch').value='';root.querySelector('#projPlanSearch').focus();break;
        case 'reset':reset();break;
        case 'closed':state();prefs.showClosed=!(prefs.showClosed||!!query.trim()||projPlanStatus!=='all');if(!prefs.showClosed){projPlanStatus='all';query='';root.querySelector('#projPlanSearch').value='';}save();refresh();break;
        case 'attention':prefs.attention=!prefs.attention;save();refresh();break;
      }
    };
    root.oninput=e=>{if(e.target.id==='projPlanSearch'&&!e.isComposing)search(e.target.value);};
    root.oncompositionend=e=>{if(e.target.id==='projPlanSearch')search(e.target.value);};
    root.onchange=e=>{if(e.target.dataset.ppSelect==='period')setFilter('period',e.target.value);if(e.target.dataset.ppSelect==='sort')setSort(e.target.value);};
    root.onkeydown=e=>{const card=e.target.closest('[data-project-index]');if(card&&e.target===card&&['Enter',' '].includes(e.key)){e.preventDefault();openProjectDetail(Number(card.dataset.projectIndex));}};
    const grid=root.querySelector('#planGrid');if(!grid||!canDrag())return;
    grid.ondragover=e=>e.preventDefault();
    grid.ondrop=e=>{e.preventDefault();const target=e.target.closest('.pp-project-card'),raw=e.dataTransfer.getData('text/plain'),from=Number(raw),to=Number(target?.dataset.projectIndex);if(!/^\d+$/.test(raw)||!target||!Number.isInteger(from)||!Number.isInteger(to)||from<0||from>=projects.length||to<0||to>=projects.length||from===to)return;const [item]=projects.splice(from,1);projects.splice(to,0,item);syncProjects();refresh();};
  }
  document.addEventListener('keydown',e=>{
    if(currentPage!=='projects'||currentProjectTab!=='plan'||document.querySelector('.modal-overlay.show'))return;
    const input=document.getElementById('projPlanSearch');if(!input)return;
    if(e.key==='/'&&!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)&&!e.target.isContentEditable||(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();input.focus();input.select();}
    if(e.key==='Escape'&&document.activeElement===input)input.blur();
  });
  return {render,refresh,bind,cardPin,canDrag,getItems,groups,setFilter,setView,setSort,search,reset,togglePin,toggleGroup,normalize};
})();
