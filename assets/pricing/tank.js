(()=>{
'use strict';
const params=new URLSearchParams(location.search);
let language=params.get('lang')==='en'?'en':'ar';
const tr=(ar,en)=>language==='en'?en:ar;
const translations={"text0":["تسعير خزانات المحروقات","Fuel tank pricing"],"text1":["حساب تكلفة التصنيع وسعر البيع","Calculate manufacturing costs and selling price"],"text2":["مواصفات الخزان","Tank specifications"],"text3":["طول الجسم الأسطواني (متر)","Cylindrical body length (m)"],"text4":["قطر الخزان / الصحن","Tank / head diameter"],"text5":["سماكة الجسم (مم)","Body thickness (mm)"],"text6":["سماكة الصحون (مم)","Head thickness (mm)"],"text7":["عدد المناهل","Number of manholes"],"text8":["عدد الصحون","Number of heads"],"text9":["أسعار المواد الخام","Raw material prices"],"text10":["طن صاج 5.80 (ريال)","5.80 mm steel per tonne (SAR)"],"text11":["طن صاج 6.80 (ريال)","6.80 mm steel per tonne (SAR)"],"text12":["المنهل الواحد (ريال)","Price per manhole (SAR)"],"text13":["هدر إضافي للصاج (%)","Additional steel waste (%)"],"text14":["أسعار الصاج افتراضية وليست عروض موردين مؤكدة.","Steel prices are defaults, not confirmed supplier quotes."],"text15":["التصنيع والربحية","Manufacturing and profitability"],"text16":["العمالة والتصنيع (ريال)","Labor and manufacturing (SAR)"],"text17":["الدهان والملحقات والاختبار (ريال)","Painting, accessories and testing (SAR)"],"text18":["هامش الربح من سعر البيع: ","Profit margin on selling price: "],"text19":[" إضافة ضريبة القيمة المضافة 15%"," Add 15% VAT"],"text20":["معاينة الخزان","Tank preview"],"text21":["رسم توضيحي غير مطابق للمقياس الهندسي.","Illustration is not to engineering scale."],"text22":["السعة الاسمية (لتر)","Nominal capacity (liters)"],"text23":["وزن الصاج النظري (كجم)","Theoretical steel weight (kg)"],"text24":["كشف تكلفة المواد","Material cost breakdown"],"text25":["المكون","Component"],"text26":["الوزن كجم","Weight (kg)"],"text27":["التكلفة ر.س","Cost (SAR)"],"text28":["نتيجة التسعير","Pricing result"],"text29":["التكلفة المدخلة (ر.س)","Entered cost (SAR)"],"text30":["الربح المتوقع (ر.س)","Expected profit (SAR)"],"text31":["تكلفة اللتر (ر.س)","Cost per liter (SAR)"],"text32":["سعر البيع التقديري (ر.س)","Estimated selling price (SAR)"],"text33":["نسخ التسعير","Copy pricing"],"text34":["طباعة / PDF","Print / PDF"],"text35":["إعادة ضبط","Reset"],"text36":["✦ مساعد التسعير — تحليل آلي","✦ Pricing assistant — automated analysis"],"text37":["تحليل قائم على قواعد حسابية محلية، وليس اتصالاً بنموذج ذكاء اصطناعي. السعة أسطوانية اسمية، والصحون محسوبة كأقراص مسطحة دون بدل التشكيل أو تخطيط قص الألواح. لا يمثل النموذج اعتماداً هندسياً أو تشغيلياً لخزان محروقات.","Analysis uses local calculation rules, without an AI service. Capacity is nominal and cylindrical. Heads are calculated as flat disks without forming allowances or sheet cutting layouts. This calculator does not provide engineering or operational approval for a fuel tank."]};
function applyLanguage(){
 document.documentElement.lang=language;
 document.documentElement.dir=language==='en'?'ltr':'rtl';
 document.title=tr('Stock Flow | تسعير الخزانات','Stock Flow | Tank pricing');
 document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=translations[el.dataset.i18n][language==='en'?1:0];});
 document.querySelectorAll('input[placeholder]').forEach(el=>{el.placeholder=tr('أدخل التكلفة','Enter cost');});
 document.querySelector('svg').setAttribute('aria-label',tr('رسم توضيحي لخزان أسطواني','Cylindrical tank illustration'));
 const status=document.getElementById('status');
 if(status)status.textContent='';
}
applyLanguage();
const theme=params.get('theme');
document.documentElement.dataset.theme=theme==='dark'?'dark':'light';
if(window.frameElement){
 const parentRoot=parent.document.body;

 const observer=new MutationObserver(()=>{
  document.documentElement.dataset.theme=parentRoot.getAttribute('data-theme')||'light';
 });
 observer.observe(parentRoot,{attributes:true,attributeFilter:['data-theme']});
 const languageObserver=new MutationObserver(()=>{
  language=parent.document.documentElement.lang==='en'?'en':'ar';
  applyLanguage();
  update();
 });
 languageObserver.observe(parent.document.documentElement,{attributes:true,attributeFilter:['lang']});
 window.addEventListener('pagehide',()=>{observer.disconnect();languageObserver.disconnect();},{once:true});
 new ResizeObserver(()=>{window.frameElement.style.height=Math.ceil(document.documentElement.scrollHeight)+'px';}).observe(document.body);
}

const $=id=>document.getElementById(id), sizes=[3000,2340,2140,2000,1890,1555,1265,1180,1140,950,875,2500,2700];sizes.forEach((d,i)=>$('diam').add(new Option(`A${i+1} — ${d} mm`,d)));const num=id=>Math.max(0,Number($(id).value)||0),fmt=(v,k=2)=>v.toLocaleString('en-US',{minimumFractionDigits:k,maximumFractionDigits:k});let report='';function update(){const d=num('diam')/1000,l=num('length'),t=num('thick'),m=Math.floor(num('mh')),p=num('p58'),bp=t===5.8?p:num('p68'),w=Math.min(100,num('waste'))/100,margin=Math.min(70,num('margin'))/100;const area=Math.PI*d*d/4,vol=area*l*1000,bw=Math.PI*d*l*t*7.85,hw=area*5.8*7.85,bc=bw*bp/1000,hc=hw*p/1000,loss=(bc+2*hc)*w,mc=m*num('mp'),materials=bc+2*hc+loss+mc,cost=materials+num('labor')+num('extra'),net=cost/(1-margin),sale=net*($('vat').checked?1.15:1);const code='A'+(sizes.indexOf(num('diam'))+1);const rows=[[tr("جسم الخزان","Tank body"),bw,bc],[tr("صحن أمامي ","Front head ")+code,hw,hc],[tr("صحن خلفي ","Rear head ")+code,hw,hc],[tr("هدر الصاج","Steel waste"),(bw+2*hw)*w,loss],[tr("المناهل × ","Manholes × ")+m,null,mc],[tr("إجمالي المواد","Total materials"),null,materials]];$('rows').innerHTML=rows.map(([a,b,c])=>`<tr><td>${a}</td><td>${b===null?'—':fmt(b)}</td><td>${fmt(c)}</td></tr>`).join('');for(const [id,v,k] of [['volume',vol,0],['weight',bw+2*hw,0],['cost',cost,2],['profit',net-cost,2],['perLiter',vol?cost/vol:0,3],['sale',sale,2]])$(id).textContent=fmt(v,k);$('marginLabel').textContent=num('margin')+'%';$('bodyText').textContent=t.toFixed(2)+' mm';$('headText').textContent=code;$('lengthText').textContent=fmt(l)+' m';$('diamText').textContent='Ø '+fmt(d,3)+' m';$('manholes').innerHTML=Array.from({length:Math.min(m,8)},(_,i)=>{const x=95+(i+1)*225/(Math.min(m,8)+1);return `<rect x="${x-13}" y="27" width="26" height="16" fill="#94a3b8" stroke="#475569"/><ellipse cx="${x}" cy="27" rx="17" ry="5" fill="#dce5ed" stroke="#475569"/>`}).join('');const invalid=[...document.querySelectorAll('input[type=number]')].some(e=>!e.validity.valid)||l<=0;const incomplete=$('labor').value===''||$('extra').value==='';$('warning').textContent=invalid?tr("راجع القيم المدخلة قبل استخدام النتيجة.","Check the inputs before using the result."):incomplete?tr("التسعير غير مكتمل: أدخل تكاليف التصنيع والملحقات.","Pricing is incomplete: enter manufacturing and accessory costs."):tr("تقدير أولي: تحقق من أسعار الموردين والهدر الفعلي قبل الاعتماد.","Preliminary estimate: verify supplier prices and actual waste before approval.");$('copy').disabled=invalid;$('analysis').textContent=`${tr(`الخزان بسعة اسمية ${fmt(vol,0)} لتر، يحتاج نظرياً ${fmt((bw+2*hw)/1000,3)} طن صاج. تكلفة الصاج قبل الهدر ${fmt(bc+2*hc)} ريال. تم تثبيت سماكة الصحنين عند 5.80 مم. `,`The tank has a nominal capacity of ${fmt(vol,0)} liters and theoretically requires ${fmt((bw+2*hw)/1000,3)} tonnes of steel. Steel cost before waste is SAR ${fmt(bc+2*hc)}. Both heads are fixed at 5.80 mm. `)}${incomplete?tr("يجب استكمال تكاليف التصنيع قبل اعتماد السعر.","Complete manufacturing costs before approving the price."):tr("هامش الربح المستهدف ","Target profit margin: ")+num('margin')+'%.'}`;report=tr(`Stock Flow — تسعير تقديري\nالطول: ${l} م\nالقطر: ${d} م (${code})\nسماكة الجسم: ${t} مم\nالصحون: 2 × 5.80 مم\nالمناهل: ${m}\nالسعة الاسمية: ${fmt(vol,0)} لتر\nوزن الصاج: ${fmt(bw+2*hw)} كجم\nالتكلفة المدخلة: ${fmt(cost)} ريال\nسعر البيع: ${fmt(sale)} ريال (${$('vat').checked?tr("شامل الضريبة","including VAT"):tr("قبل الضريبة","excluding VAT")})\n${$('warning').textContent}`,`Stock Flow — Estimated pricing\nLength: ${l} m\nDiameter: ${d} m (${code})\nBody thickness: ${t} mm\nHeads: 2 × 5.80 mm\nManholes: ${m}\nNominal capacity: ${fmt(vol,0)} liters\nSteel weight: ${fmt(bw+2*hw)} kg\nEntered cost: SAR ${fmt(cost)}\nSelling price: SAR ${fmt(sale)} (${$('vat').checked?'including VAT':'excluding VAT'})\n${$('warning').textContent}`);}document.querySelectorAll('input,select').forEach(e=>e.addEventListener('input',update));$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(report);$('status').textContent=tr("تم نسخ التسعير","Pricing copied");}catch{const a=document.createElement('textarea');a.value=report;document.body.append(a);a.select();const ok=document.execCommand('copy');a.remove();$('status').textContent=ok?tr("تم النسخ","Copied"):tr("تعذر النسخ؛ استخدم الطباعة.","Unable to copy; use print instead.");}};$('print').onclick=()=>window.print();
$('reset').onclick=()=>{sessionStorage.removeItem('stockflow_tank_pricing_draft');location.reload();};
const fields=[...document.querySelectorAll('input[id],select[id]')];
try{
 const draft=JSON.parse(sessionStorage.getItem('stockflow_tank_pricing_draft')||'null');
 if(draft)fields.forEach(field=>{if(Object.hasOwn(draft,field.id)){if(field.type==='checkbox')field.checked=!!draft[field.id];else field.value=draft[field.id];}});
}catch{}
fields.forEach(field=>field.addEventListener('input',()=>{
 try{sessionStorage.setItem('stockflow_tank_pricing_draft',JSON.stringify(Object.fromEntries(fields.map(input=>[input.id,input.type==='checkbox'?input.checked:input.value]))));}catch{}
}));
update();

})();
