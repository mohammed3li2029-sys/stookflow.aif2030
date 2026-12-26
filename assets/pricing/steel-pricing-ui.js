(()=>{
  'use strict';
  let result=null,busy=false,error='';
  const tr=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const slots=[...document.querySelectorAll('[data-steel-price]')];
  function errorMessage(){
    const messages={
      AI_RATE_LIMIT:['تم بلوغ حد الطلبات المؤقت. حاول بعد قليل.','Temporary request limit reached. Try again shortly.'],
      AI_SEARCH_QUOTA:['تم بلوغ حصة البحث عن الأسعار لدى خدمة AI. تحقق من حصة Google Search في مشروع الخدمة.','The AI service’s price-search quota has been reached. Check the project’s Google Search quota.'],
      AI_DAILY_QUOTA:['تم بلوغ الحصة اليومية لخدمة AI. تحقق من حدود الاستخدام في مشروع الخدمة.','The AI service’s daily quota has been reached. Check the project’s usage limits.'],
      AI_QUOTA_LIMIT:['خدمة AI رفضت بحث الأسعار بسبب حد الاستخدام. تحقق من حصة الخدمة.','The AI service rejected the price search due to a usage limit. Check the service quota.'],
      AI_SEARCH_UNAVAILABLE:['البحث على الويب غير متاح في إعدادات خدمة AI الحالية.','Web search is unavailable with the current AI service configuration.']
    };
    return messages[error]?tr(...messages[error]):tr('تعذر جلب الاقتراح. حاول مرة أخرى.','Could not load the suggestion. Try again.');
  }
  function render(){
    slots.forEach(slot=>{
      slot.replaceChildren();
      const heading=document.createElement('strong');
      heading.textContent=tr('✦ سعر الصاج اليوم · مقترح AI','✦ Today’s steel price · AI suggestion');
      slot.append(heading);
      const price=result?.prices.find(item=>item.thickness===slot.dataset.steelPrice)?.price;
      const message=document.createElement('span');
      message.textContent=busy?tr('جارٍ البحث عن سعر اليوم…','Searching for today’s price…'):error?errorMessage():price?`${price.toLocaleString('en-US',{maximumFractionDigits:2})} ${tr('ر.س / طن — قبل الضريبة والنقل','SAR / tonne — excluding VAT and delivery')}`:tr('لم يتوفر سعر موثق لهذه السماكة اليوم.','No verified price for this thickness is available today.');
      slot.append(message);
      if(result){
        const date=document.createElement('small');
        date.textContent=tr('آخر بحث: ','Last checked: ')+new Intl.DateTimeFormat(document.documentElement.lang==='en'?'en-GB':'ar-SA',{timeZone:'Asia/Riyadh',calendar:'gregory',dateStyle:'short',timeStyle:'short'}).format(new Date(result.checkedAt));
        slot.append(date);
      }
      const actions=document.createElement('div');actions.className='ai-steel-actions';
      if(price&&!busy&&!error){
        const apply=document.createElement('button');apply.type='button';
        apply.textContent=tr('استخدام السعر','Use price');
        apply.onclick=()=>{
          const field=document.getElementById(slot.dataset.steelPrice==='5.80'?'p58':'p68');
          field.value=String(price);field.dispatchEvent(new Event('input',{bubbles:true}));
          apply.textContent=tr('تم استخدام السعر','Price applied');
        };
        actions.append(apply);
      }
      const refresh=document.createElement('button');refresh.type='button';refresh.className='secondary';refresh.disabled=busy;
      refresh.textContent=tr('تحديث الاقتراح','Refresh suggestion');refresh.onclick=()=>load(true);actions.append(refresh);
      slot.append(actions);
      if(result?.sources.length&&!busy&&!error){
        const sources=document.createElement('div');sources.className='ai-steel-sources';
        result.sources.forEach((source,index)=>{
          const link=document.createElement('a');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';
          link.textContent=source.title||tr('مصدر ','Source ')+(index+1);sources.append(link);
        });
        slot.append(sources);
      }
    });
    const suggestions=document.getElementById('steelSearchSuggestions');
    suggestions.replaceChildren();suggestions.hidden=!result?.searchHtml||busy||!!error;
    if(!suggestions.hidden){
      const frame=document.createElement('iframe');
      frame.title=tr('اقتراحات بحث Google','Google Search suggestions');
      frame.setAttribute('sandbox','allow-popups allow-popups-to-escape-sandbox');
      frame.srcdoc=result.searchHtml;suggestions.append(frame);
    }
  }
  async function load(refresh=false){
    if(busy)return;
    busy=true;error='';render();
    try{
      const service=window.frameElement?parent.StockFlowSteelPricing:window.StockFlowSteelPricing;
      if(!service)throw new Error('AI_UNAVAILABLE');
      result=await service.suggest({refresh});
    }catch(err){error=err.message||'AI_REQUEST_FAILED';}
    finally{busy=false;render();}
  }
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  if(window.frameElement&&parent.document.readyState==='loading'){
    busy=true;render();parent.addEventListener('DOMContentLoaded',()=>{busy=false;load();},{once:true});
  }else load();
})();
