/* Project phase tree. Existing phases stay in place; children travel with their parent. */
let ptProjectTemplatesLoaded=false;
function ptCanMigrateHngTemplates(){return typeof hasRemoteDataConfig==='undefined'||!hasRemoteDataConfig||ptProjectTemplatesLoaded;}
function ptIsHng(project){return String(project?.type||project?.typeAr||'').trim().toUpperCase()==='HNG';}
function ptHngPhases(){
  // Only the phase names/structure come from the reference, never its dates,
  // people, notes or completion percentages.
  const definitions=[
    ['مخطط مبدئي','Preliminary drawing','استلام العميل','Customer receipt'],
    ['طلب المواد الأساسية','Primary materials request','وصول المواد','Materials arrival'],
    ['أنكر بولت','Anchor bolts','انتهاء التركيب','Installation completion'],
    ['اعتماد التصنيع (المخطط)','Manufacturing approval (drawing)','تسليم قسم الإنتاج','Handover to production'],
    ['طلب التغطية','Cladding request','موعد الوصول','Arrival date'],
    ['تركيب الهيكل','Structure installation','موعد التغطية','Cladding date'],
    ['التغطية','Cladding','التسليم النهائي','Final handover']
  ];
  const phase=(nameAr,name)=>({id:ptUid(),name,nameAr,start:'',end:'',resp:'',status:'notStarted',progress:0,notes:'',notesAr:''});
  return definitions.map(([ar,en,subAr,subEn])=>({...phase(ar,en),open:true,subs:[phase(subAr,subEn)]}));
}
function ptDefaultProjectPhases(type){
  if(ptIsHng({type}))return ptHngPhases();
  return defaultPhases.map(dp=>({id:dp.id,name:dp.name,nameAr:dp.nameAr,status:'notStarted',start:'',end:'',resp:'',notes:'',notesAr:'',progress:0}));
}
function ptEnsureHngTemplate(project){
  if(!ptCanMigrateHngTemplates()||!ptIsHng(project)||project.phaseTemplate==='HNG-v1')return false;
  if((project.phases||[]).length){
    const backup={savedAt:new Date().toISOString(),template:project.phaseTemplate||'',progress:project.progress,phases:JSON.parse(JSON.stringify(project.phases))};
    project.phaseTemplateHistory=[...(Array.isArray(project.phaseTemplateHistory)?project.phaseTemplateHistory:[]),backup];
  }
  project.phases=ptHngPhases();project.phaseTemplate='HNG-v1';project.progress=0;
  return true;
}
function ptMigrateHngTemplates(fromServer=false){
  if(fromServer)ptProjectTemplatesLoaded=true;
  if(!ptCanMigrateHngTemplates())return;
  const changed=[];
  projects.forEach(p=>{if(ptEnsureHngTemplate(p)){p.updatedAt=new Date().toISOString();changed.push(p);}});
  if(!changed.length)return;
  saveProjectsToStorage();
  // One batch containing only migrated rows. Do not queue multiple syncRow
  // calls: the existing backend shares its row-write timer for this table.
  if(window.StockFlowBackend?.enabled)window.StockFlowBackend.syncCollection('projects',changed,'id');
}
function ptText(ar,en){return lang==='en'?en:ar;}
function ptProgress(phase){
  const value=Number(phase.progress);
  return phase.progress!=null&&Number.isFinite(value)?Math.max(0,Math.min(100,Math.round(value))):getPhaseProgressFromStatus(phase.status);
}
function ptChildren(phase){return Array.isArray(phase?.subs)?phase.subs:[];}
function ptHasOverrides(phase){return ['start','end','progress','status'].some(key=>Object.prototype.hasOwnProperty.call(phase.phaseOverrides||{},key));}
function ptSummary(phase){
  const subs=ptChildren(phase);
  if(!subs.length)return {progress:ptProgress(phase),status:phase.status||'notStarted',start:phaseDateToIso(phase.start),end:phaseDateToIso(phase.end),auto:false};
  const progress=Math.round(subs.reduce((sum,s)=>sum+ptProgress(s),0)/subs.length);
  const starts=subs.map(s=>phaseDateToIso(s.start)).filter(Boolean).sort();
  const ends=subs.map(s=>phaseDateToIso(s.end)).filter(Boolean).sort();
  const summary={progress,status:progress===100?'completed':subs.some(s=>s.status==='delayed')?'delayed':progress>0||subs.some(s=>s.status==='inProgress')?'inProgress':'notStarted',start:starts[0]||'',end:ends.at(-1)||'',auto:true};
  for(const key of ['start','end','progress','status'])if(Object.prototype.hasOwnProperty.call(phase.phaseOverrides||{},key))summary[key]=phase.phaseOverrides[key];
  return summary;
}
function ptOverall(project){const phases=project.phases||[];return phases.length?Math.round(phases.reduce((sum,p)=>sum+ptSummary(p).progress,0)/phases.length):0;}
function ptName(phase){return (lang==='en'?phase.name||phase.nameAr:phase.nameAr||phase.name)||(phase.name!=null||phase.nameAr!=null?'':getPhaseLabel(phase.id));}
function ptRef(phase,index){return escapeHtml(JSON.stringify(phase.id==null?index:String(phase.id)));}
function ptContext(element){
  const root=element.closest('.project-phases'),group=element.closest('.pt-group');
  const idx=root?projectIndexForRef(root.dataset.project):-1,project=projects[idx];
  const phase=project&&group?project.phases[phaseIndexForRef(project,JSON.parse(group.dataset.phase))]:null;
  const row=element.closest('.pt-row'),subRef=row?.dataset.sub;
  const item=subRef!=null?ptChildren(phase).find((s,i)=>String(s.id??i)===subRef):phase;
  return {root,group,row,idx,project,phase,item};
}
function ptPersist(idx){
  const p=projects[idx];if(!p)return;
  (p.phases||[]).forEach(ph=>{if(ptChildren(ph).length){const {auto,...summary}=ptSummary(ph);Object.assign(ph,summary);}});
  p.progress=ptOverall(p);syncCurrentProject(idx);
}
function ptLate(phase){const c=ptSummary(phase),now=new Date();const today=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;return !!c.end&&c.end<today&&c.progress<100;}
function ptStats(project){
  const phases=project.phases||[],subs=phases.flatMap(ptChildren),leaves=phases.flatMap(p=>ptChildren(p).length?ptChildren(p):[p]);
  return [[ptText('التقدم الكلي','Overall progress'),ptOverall(project)+'%'],[ptText('المراحل الرئيسية المكتملة','Main phases completed'),`${phases.filter(p=>ptSummary(p).progress===100).length} / ${phases.length}`],[ptText('المراحل الفرعية المكتملة','Subphases completed'),`${subs.filter(s=>ptProgress(s)===100).length} / ${subs.length}`],[ptText('مراحل متأخرة','Overdue phases'),leaves.filter(ptLate).length]].map(([label,value],i)=>`<div class="pt-stat${i===3&&value?' pt-late':''}"><span>${label}</span><b>${value}</b>${i===0?`<div class="pt-meter"><i style="width:${ptOverall(project)}%"></i></div>`:''}</div>`).join('');
}
function ptRow(phase,i,parent,j){
  const sub=!!parent,c=sub?{...phase,progress:ptProgress(phase),auto:false}:ptSummary(phase);
  const children=ptChildren(phase),automatic=c.auto,autoTitle=ptText('محسوب من المراحل الفرعية ويمكن تعديله مباشرة','Calculated from subphases; editable directly');
  const field=(key,value,placeholder='')=>`<input class="pt-input" data-field="${key}" value="${escapeHtml(value||'')}" placeholder="${placeholder}" onchange="ptEdit(this)">`;
  const date=key=>`<input class="pt-input pt-date${key==='end'&&ptLate(phase)?' pt-late':''}" type="date" data-field="${key}" value="${escapeHtml(phaseDateToIso(c[key]))}" ${automatic?'title="'+autoTitle+'"':''} aria-label="${key==='start'?ptText('تاريخ البدء','Start date'):ptText('تاريخ الانتهاء','End date')}" onchange="ptEdit(this)">`;
  return `<div class="pt-row ${sub?'pt-sub':'pt-main'}" ${sub?`data-sub="${escapeHtml(String(phase.id??j))}"`:''} data-status="${c.status}">
    <div class="pt-cell pt-order"><button class="phase-drag-handle" type="button" onpointerdown="ptDrag(event)" onkeydown="ptReorderKey(event)" aria-label="${ptText('إعادة ترتيب المرحلة','Reorder phase')}" title="${ptText('اسحب الصف أو استخدم الأسهم لترتيبه','Drag the row or use arrow keys to reorder')}">⠿</button>${sub?'':`<span class="pt-number">${i+1}</span>`}</div>
    <div class="pt-cell pt-name">${sub?`<span class="pt-subnumber">${i+1}.${j+1}</span>`:`<button class="pt-toggle${children.length?'':' pt-invisible'}" type="button" onclick="ptToggle(this)" aria-expanded="${phase.open!==false}" aria-label="${ptText('إظهار المراحل الفرعية','Show subphases')}">⌄</button>`}${field('name',ptName(phase),ptText('اسم المرحلة','Phase name'))}${automatic?`<span class="pt-count">${children.filter(s=>ptProgress(s)===100).length}/${children.length}</span>`:''}</div>
    <div class="pt-cell">${date('start')}</div><div class="pt-cell">${date('end')}</div>
    <div class="pt-cell">${field('resp',phase.resp,ptText('الاسم','Name'))}</div>
    <div class="pt-cell"><div class="pt-progress"><b>${c.progress}%</b><div class="pt-meter"><i style="width:${c.progress}%"></i><input type="range" min="0" max="100" step="1" value="${c.progress}" data-field="progress" aria-label="${ptText('نسبة الإنجاز','Progress')}" oninput="ptEdit(this,false)" onchange="ptEdit(this)"></div>${automatic?`<button type="button" class="pt-reset" ${ptHasOverrides(phase)?'':'hidden'} onclick="ptResetAutomatic(this)" title="${ptText('إرجاع التواريخ والإنجاز للحساب من المراحل الفرعية','Recalculate dates and progress from subphases')}" aria-label="${ptText('إرجاع الحساب من المراحل الفرعية','Recalculate from subphases')}">↻</button>`:''}</div></div>
    <div class="pt-cell"><select class="pt-input pt-status" data-field="status" onchange="ptEdit(this)">${['notStarted','inProgress','completed','delayed'].map(status=>`<option value="${status}"${c.status===status?' selected':''}>${getPhaseStatusLabel(status)}</option>`).join('')}</select></div>
    <div class="pt-cell">${field('notes',lang==='en'?phase.notes:phase.notesAr||phase.notes,ptText('ملاحظات','Notes'))}</div>
    <div class="pt-cell pt-actions">${sub?'':`<button class="pt-icon pt-add" type="button" onclick="ptAdd(this,true)" title="${ptText('إضافة مرحلة فرعية','Add subphase')}" aria-label="${ptText('إضافة مرحلة فرعية','Add subphase')}">+</button>`}<button class="pt-icon pt-delete" type="button" onclick="ptDelete(this)" title="${ptText('حذف المرحلة','Delete phase')}" aria-label="${ptText('حذف المرحلة','Delete phase')}">${ICONS.trash}</button></div>
  </div>`;
}
function renderProjectPhaseTree(project){
  const phases=project.phases||[],L=STR[lang].projects;
  return `<section class="project-phases" data-project="${escapeHtml(String(project.id))}"><div class="pt-stats">${ptStats(project)}</div>
    <div class="pt-toolbar"><b>${ptText('مراحل المشروع','Project phases')}</b><span>${phases.length} ${ptText('رئيسية','main')} · ${phases.reduce((n,p)=>n+ptChildren(p).length,0)} ${ptText('فرعية','subphases')}</span><div><button class="pt-link" onclick="ptExpand(this,true)">${ptText('توسيع الكل','Expand all')}</button><button class="pt-link" onclick="ptExpand(this,false)">${ptText('طي الكل','Collapse all')}</button></div></div>
    <div class="pt-scroll"><div class="pt-table"><div class="pt-row pt-head">${[ptText('الترتيب','Order'),L.phase,L.startDatePhase,L.endDatePhase,L.responsible,L.progress,L.phaseStatus,ptText('ملاحظات','Notes'),ptText('إجراءات','Actions')].map(label=>`<div class="pt-cell">${label}</div>`).join('')}</div><div class="pt-groups">
    ${phases.map((p,i)=>`<section class="pt-group${p.open===false?'':' pt-open'}" data-phase="${ptRef(p,i)}">${ptRow(p,i)}<div class="pt-subwrap" ${p.open===false?'inert':''}><div class="pt-subinner">${ptChildren(p).map((s,j)=>ptRow(s,i,p,j)).join('')}${ptChildren(p).length?`<div class="pt-quick"><span>+</span><input class="pt-input" placeholder="${ptText('إضافة مرحلة فرعية… اكتب الاسم واضغط Enter','Add a subphase… type a name and press Enter')}" aria-label="${ptText('اسم المرحلة الفرعية الجديدة','New subphase name')}" onkeydown="if(event.key==='Enter'){event.preventDefault();ptAdd(this,true,this.value)}"><button class="pt-link" onclick="ptAdd(this,true,this.previousElementSibling.value)">${ptText('إضافة','Add')}</button></div>`:''}</div></div></section>`).join('')}
    ${phases.length?'':`<div class="pt-empty">${ptText('أضف أول مرحلة لبدء خطة المشروع','Add the first phase to start the project plan')}</div>`}</div></div></div>
    <div class="pt-footer"><button class="btn-mini" onclick="ptAdd(this,false)">+ ${ptText('إضافة مرحلة رئيسية','Add main phase')}</button>${project.phaseTemplateHistory?.length?`<button class="btn-mini" onclick="ptOpenPhaseBackups(this)">${ptText('نسخة المراحل السابقة','Previous phases backup')}</button>`:''}<button class="btn-mini" onclick="ptSave(this)">${ptText('حفظ التغييرات','Save changes')}</button></div></section>`;
}
function ptOpenPhaseBackups(button){
  const {project}=ptContext(button);if(!project)return;
  document.getElementById('phaseBackupsOverlay')?.remove();
  const overlay=document.createElement('div');overlay.id='phaseBackupsOverlay';overlay.className='modal-overlay show';overlay.style.zIndex='12000';
  const ref=escapeHtml(JSON.stringify(String(project.id)));
  overlay.innerHTML=`<div class="modal" style="max-width:620px"><h3>${ptText('نسخ المراحل السابقة','Previous phase backups')}</h3>${(project.phaseTemplateHistory||[]).map((backup,i)=>`<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid var(--border)"><div><b>${(backup.phases||[]).length} ${ptText('مراحل رئيسية','main phases')}</b><div style="font-size:11px;color:var(--text-2);margin-top:5px" dir="ltr">${escapeHtml(backup.savedAt||'')}</div></div><button class="btn-mini" onclick="ptDownloadPhaseBackup(${ref},${i})">${ptText('تنزيل النسخة','Download backup')}</button></div>`).join('')}<button class="btn-mini" style="margin-top:16px" onclick="document.getElementById('phaseBackupsOverlay').remove()">${ptText('إغلاق','Close')}</button></div>`;
  overlay.onclick=e=>{if(e.target===overlay)overlay.remove();};document.body.append(overlay);
}
function ptDownloadPhaseBackup(projectRef,index){
  const project=projects[projectIndexForRef(projectRef)],backup=project?.phaseTemplateHistory?.[index];if(!backup)return;
  const blob=new Blob([JSON.stringify({projectId:project.id,...backup},null,2)],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='project-phases-backup-'+String(project.id).replace(/[^a-z0-9_-]/gi,'_')+'-'+(index+1)+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function ptToggle(button){const c=ptContext(button);if(!c.phase)return;c.phase.open=c.phase.open===false;ptSetOpen(c.group,c.phase.open);}
function ptSetOpen(group,open){group.classList.toggle('pt-open',open);const wrap=group.querySelector('.pt-subwrap');if(wrap)wrap.inert=!open;group.querySelector('.pt-toggle')?.setAttribute('aria-expanded',String(open));}
function ptExpand(button,open){const c=ptContext(button);if(!c.project)return;c.root.querySelectorAll('.pt-group').forEach(group=>{const p=c.project.phases[phaseIndexForRef(c.project,JSON.parse(group.dataset.phase))];if(p)p.open=open;ptSetOpen(group,open);});}
function ptUpdate(root,project){
  root.querySelector('.pt-stats').innerHTML=ptStats(project);
  root.querySelectorAll('.pt-group').forEach(group=>{
    const phase=project.phases[phaseIndexForRef(project,JSON.parse(group.dataset.phase))];if(!phase)return;
    const rows=[group.querySelector('.pt-main'),...group.querySelectorAll('.pt-sub')];
    rows.forEach((row,i)=>{
      const item=i?ptChildren(phase).find((s,j)=>String(s.id??j)===row.dataset.sub):phase;if(!item)return;
      const c=i?{...item,progress:ptProgress(item)}:ptSummary(item);
      row.dataset.status=c.status;row.querySelector('.pt-progress b').textContent=c.progress+'%';row.querySelector('.pt-meter i').style.width=c.progress+'%';
      const range=row.querySelector('[data-field="progress"]');if(range)range.value=c.progress;
      const reset=row.querySelector('.pt-reset');if(reset)reset.hidden=!ptHasOverrides(item);
      row.querySelector('[data-field="status"]').value=c.status;
      for(const key of ['start','end']){const field=row.querySelector(`[data-field="${key}"]`);if(c.auto)field.value=c[key];field.classList.toggle('pt-late',key==='end'&&ptLate(item));}
      const count=row.querySelector('.pt-count');if(count)count.textContent=ptChildren(item).filter(s=>ptProgress(s)===100).length+'/'+ptChildren(item).length;
    });
  });
}
function ptEdit(input,persist=true){
  const c=ptContext(input),field=input.dataset.field;if(!c.item||!['name','resp','notes','start','end','status','progress'].includes(field))return;
  const parent=c.item===c.phase&&ptChildren(c.phase).length;
  if((field==='start'||field==='end')&&input.value){
    const summary=ptSummary(c.item),other=phaseDateToIso(summary[field==='start'?'end':'start']);
    if(!phaseDateToIso(input.value)||(other&&(field==='start'?input.value>other:input.value<other))){showToast(ptText('تاريخ النهاية يجب ألا يسبق تاريخ البدء','End date must not precede start date'));input.value=phaseDateToIso(summary[field]);return;}
  }
  if(field==='name')c.item[lang==='en'?'name':'nameAr']=input.value;
  else c.item[field]=field==='progress'?Math.max(0,Math.min(100,Number(input.value)||0)):input.value;
  if(field==='notes')c.item.notesAr=input.value;
  if(field==='progress')c.item.status=c.item.progress===100?'completed':c.item.progress>0?'inProgress':'notStarted';
  if(field==='status')c.item.progress=getPhaseProgressFromStatus(input.value);
  if(parent&&['start','end','status','progress'].includes(field)){
    c.item.phaseOverrides={...c.item.phaseOverrides,[field]:c.item[field]};
    if(field==='status'||field==='progress')Object.assign(c.item.phaseOverrides,{progress:c.item.progress,status:c.item.status});
  }
  ptUpdate(c.root,c.project);if(persist)ptPersist(c.idx);
}
function ptResetAutomatic(button){
  const c=ptContext(button);if(!c.phase)return;
  delete c.phase.phaseOverrides;ptUpdate(c.root,c.project);ptPersist(c.idx);
}
function ptUid(){return 'P'+Date.now()+'-'+Math.random().toString(36).slice(2,9);}
function ptAdd(button,sub,name){
  const c=ptContext(button);if(!c.project||sub&&!c.phase)return;
  if(name!==undefined&&!name.trim())return;
  const label=(name||'').trim();
  const item={id:ptUid(),name:label,nameAr:label,start:'',end:'',resp:sub?c.phase.resp||'':'',status:'notStarted',progress:0,notes:'',notesAr:''};
  if(sub){
    if(!ptChildren(c.phase).length)c.phase.manualPhase={start:c.phase.start,end:c.phase.end,status:c.phase.status,progress:c.phase.progress};
    c.phase.subs=ptChildren(c.phase);c.phase.subs.push(item);c.phase.open=true;
  }else{c.project.phases=Array.isArray(c.project.phases)?c.project.phases:[];c.project.phases.push(item);}
  ptPersist(c.idx);refreshProjectPhases(String(c.project.id));
  const root=document.querySelector('.project-phases');if(!root)return;
  const rows=[...root.querySelectorAll(sub?'.pt-sub':'.pt-main')];
  const row=sub?rows.find(r=>r.dataset.sub===item.id):rows.at(-1);
  if(row){row.classList.add('pt-fresh');row.scrollIntoView({block:'nearest'});row.querySelector('[data-field="name"]')?.focus();}
}
function ptDelete(button){
  const c=ptContext(button);if(!c.item)return;
  if(!button.classList.contains('pt-armed')){button.classList.add('pt-armed');button.title=ptText('اضغط مجددًا لتأكيد الحذف','Click again to confirm deletion');button.setAttribute('aria-label',button.title);button.textContent='?';setTimeout(()=>{if(button.isConnected){button.classList.remove('pt-armed');button.innerHTML=ICONS.trash;button.title=ptText('حذف المرحلة','Delete phase');button.setAttribute('aria-label',button.title);}},3000);return;}
  if(c.item===c.phase)c.project.phases.splice(c.project.phases.indexOf(c.phase),1);
  else{
    c.phase.subs.splice(c.phase.subs.indexOf(c.item),1);
    if(!c.phase.subs.length){
      if(c.phase.manualPhase){Object.assign(c.phase,c.phase.manualPhase);delete c.phase.manualPhase;}
      for(const key of ['start','end','status','progress'])if(Object.prototype.hasOwnProperty.call(c.phase.phaseOverrides||{},key))c.phase[key]=c.phase.phaseOverrides[key];
      delete c.phase.phaseOverrides;
    }
  }
  ptPersist(c.idx);refreshProjectPhases(String(c.project.id));
}
function ptSave(button){const c=ptContext(button);if(!c.project)return;ptPersist(c.idx);showSuccessCheck(ptText('تم حفظ المراحل!','Phases saved!'));}
function ptReorderKey(event){
  if(!['ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();
  const c=ptContext(event.currentTarget),list=c.item===c.phase?c.project?.phases:c.phase?.subs;if(!list)return;
  const from=list.indexOf(c.item),to=from+(event.key==='ArrowUp'?-1:1);if(from<0||to<0||to>=list.length)return;
  [list[from],list[to]]=[list[to],list[from]];ptPersist(c.idx);refreshProjectPhases(String(c.project.id));
  const root=document.querySelector('.project-phases');const rows=root?.querySelectorAll(c.item===c.phase?'.pt-main':'.pt-group');
  const row=c.item===c.phase?rows?.[to]:[...rows||[]].find(g=>JSON.parse(g.dataset.phase)===(c.phase.id==null?c.project.phases.indexOf(c.phase):String(c.phase.id)))?.querySelectorAll('.pt-sub')[to];
  row?.querySelector('.phase-drag-handle')?.focus({preventScroll:true});
}
function ptDrag(event){
  if(event.button!==0)return;event.preventDefault();
  const handle=event.currentTarget,c=ptContext(handle);if(!c.item)return;
  const sub=c.item!==c.phase,list=sub?c.phase.subs:c.project.phases,source=sub?c.row:c.group;
  const container=source.parentElement,nodes=[...container.children].filter(n=>n.classList.contains(sub?'pt-sub':'pt-group'));
  const bounds=nodes.map(n=>n.getBoundingClientRect()),from=nodes.indexOf(source),rect=bounds[from],snapshot=list.slice();
  let to=from,active=false,preview;
  const move=e=>{
    if(e.pointerId!==event.pointerId)return;if(!active&&Math.abs(e.clientY-event.clientY)<5)return;
    if(!active){
      active=true;preview=document.createElement('div');preview.className='project-phases pt-drag-preview';preview.dir=lang==='en'?'ltr':'rtl';preview.style.width=rect.width+'px';
      const clone=source.cloneNode(true);clone.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
      const fields=source.querySelectorAll('input,select');clone.querySelectorAll('input,select').forEach((f,i)=>{f.value=fields[i].value;f.tabIndex=-1;});preview.append(clone);document.body.append(preview);preview.setAttribute('aria-hidden','true');source.classList.add('pt-lifted');container.classList.add('pt-reordering');handle.setAttribute('aria-pressed','true');
    }
    preview.style.left=rect.left+e.clientX-event.clientX+'px';preview.style.top=rect.top+e.clientY-event.clientY+'px';
    to=bounds.reduce((n,b,i)=>n+(i!==from&&e.clientY>b.top+b.height/2?1:0),0);
    const order=nodes.filter(n=>n!==source);order.splice(to,0,source);let top=bounds[0].top;
    order.forEach(node=>{const i=nodes.indexOf(node);node.style.transform=`translateY(${top-bounds[i].top}px)`;top+=bounds[i].height;});
  };
  const finish=e=>{
    if(e.pointerId!==event.pointerId)return;
    for(const type of ['pointerup','pointercancel','lostpointercapture'])handle.removeEventListener(type,finish);handle.removeEventListener('pointermove',move);
    preview?.remove();source.classList.remove('pt-lifted');container.classList.remove('pt-reordering');handle.removeAttribute('aria-pressed');nodes.forEach(n=>n.style.removeProperty('transform'));
    const live=ptContext(handle),current=sub?live.phase?.subs:live.project?.phases;
    if(e.type!=='pointerup'||!active||to===from||!container.isConnected||current!==list||snapshot.length!==list.length||snapshot.some((p,i)=>p!==list[i]))return;
    list.splice(to,0,list.splice(from,1)[0]);ptPersist(live.idx);refreshProjectPhases(String(live.project.id));
  };
  handle.setPointerCapture(event.pointerId);handle.addEventListener('pointermove',move);for(const type of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(type,finish);
}
function renderProjectPhaseChips(project){
  return `<div class="pt-card-phases" data-project="${escapeHtml(String(project.id))}"><div class="pt-chips">${(project.phases||[]).map((phase,i)=>{
    const c=ptSummary(phase),subs=ptChildren(phase);
    return `<button type="button" class="pt-chip" data-phase="${ptRef(phase,i)}" data-status="${c.status}" aria-expanded="false" onclick="ptCardToggle(event,this)"><span>${escapeHtml(ptName(phase))}</span><small>${c.progress}%</small>${subs.length?`<div class="pt-chip-subs">${subs.map(s=>`<i data-status="${s.status}" style="--progress:${ptProgress(s)}%"></i>`).join('')}</div>`:''}</button>`;
  }).join('')}</div><div class="pt-card-detail" hidden></div></div>`;
}
function ptCardToggle(event,button){
  event.stopPropagation();const root=button.closest('.pt-card-phases'),p=projects[projectIndexForRef(root.dataset.project)];if(!p)return;
  const panel=root.querySelector('.pt-card-detail'),wasOpen=button.getAttribute('aria-expanded')==='true';
  root.querySelectorAll('.pt-chip').forEach(b=>b.setAttribute('aria-expanded','false'));panel.hidden=wasOpen;if(wasOpen)return;
  const phase=p.phases[phaseIndexForRef(p,JSON.parse(button.dataset.phase))];if(!phase)return;
  button.setAttribute('aria-expanded','true');
  panel.innerHTML=`<b>${escapeHtml(ptName(phase))}</b>${ptChildren(phase).length?ptChildren(phase).map(s=>`<div class="pt-card-sub"><span>${escapeHtml(ptName(s))}</span><small>${getPhaseStatusLabel(s.status)} · ${ptProgress(s)}%</small></div>`).join(''):`<p>${ptText('لا توجد مراحل فرعية بعد','No subphases yet')}</p>`}<button type="button" class="pt-link" onclick="ptCardOpen(event,this)">${ptText('فتح في المراحل','Open project phases')} ←</button>`;
}
function ptCardOpen(event,button){event.stopPropagation();const idx=projectIndexForRef(button.closest('.pt-card-phases').dataset.project);if(idx>=0)openProjectDetail(idx,'phases');}
