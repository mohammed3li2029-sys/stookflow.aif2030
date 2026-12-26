/* Uses the configured system AI without sharing customer or warehouse data. */
(()=>{
  'use strict';
  const cacheKey='stockflow_steel_market_v1';
  let pending;
  const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const safeUrl=value=>{try{const url=new URL(value);return url.protocol==='https:'?url.href:null;}catch{return null;}};
  async function requestError(response){
    let payload={};
    try{payload=await response.json();}catch{}
    const details=payload.error?.details||[];
    const violations=details.flatMap(detail=>detail.violations||[]);
    const metrics=violations.map(item=>`${item.quotaMetric||''} ${item.quotaId||''}`).join(' ');
    const message=String(payload.error?.message||'');
    let code='AI_REQUEST_FAILED';
    if(response.status===429){
      code='AI_QUOTA_LIMIT';
      if(/search|ground/i.test(metrics+' '+message))code='AI_SEARCH_QUOTA';
      else if(/per.?day|daily/i.test(metrics))code='AI_DAILY_QUOTA';
      else if(/per.?minute/i.test(metrics)||message==='Too many requests. Try again in a minute.')code='AI_RATE_LIMIT';
    }else if(/search|ground/i.test(message)&&[400,403].includes(response.status))code='AI_SEARCH_UNAVAILABLE';
    return new Error(code);
  }
  function parseResult(data,date){
    const candidate=data?.candidates?.[0];
    const text=candidate?.content?.parts?.filter(part=>!part.thought).map(part=>part.text||'').join('').trim()||'';
    const json=JSON.parse(text.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
    const metadata=candidate?.groundingMetadata;
    const supported=new Set((metadata?.groundingSupports||[]).flatMap(support=>support.groundingChunkIndices||[]));
    const sources=(metadata?.groundingChunks||[]).map((chunk,index)=>({url:safeUrl(chunk.web?.uri),title:String(chunk.web?.title||''),index})).filter(source=>source.url&&supported.has(source.index));
    // Never present an ungrounded or old number as today's price.
    const prices=['5.80','6.80'].map(thickness=>{
      const item=Array.isArray(json.prices)?json.prices.find(item=>item.thickness===thickness):null;
      const valid=item&&typeof item.price==='number'&&Number.isFinite(item.price)&&item.price>0&&item.price<=100000&&item.date===date&&sources.length>0&&json.currency==='SAR'&&json.unit==='tonne'&&json.vatIncluded===false;
      return {thickness,price:valid?Math.round(item.price*100)/100:null,date:valid?date:null};
    });
    return {date,checkedAt:new Date().toISOString(),prices,sources,searchHtml:typeof metadata?.searchEntryPoint?.renderedContent==='string'?metadata.searchEntryPoint.renderedContent:''};
  }
  async function request(){
    const cfg=window.AI_CONFIG||{};
    if(!cfg.apiKey&&!cfg.proxyUrl)throw new Error('AI_UNAVAILABLE');
    const date=today();
    const url=cfg.apiKey?`${cfg.apiBase||'https://generativelanguage.googleapis.com/v1beta/models/'}${cfg.model}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`:`${cfg.proxyUrl}?model=${encodeURIComponent(cfg.model)}`;
    const headers={'Content-Type':'application/json'};
    if(!cfg.apiKey&&window.STOCKFLOW_SUPABASE_CONFIG?.anonKey)headers.apikey=window.STOCKFLOW_SUPABASE_CONFIG.anonKey;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),45000);
    try{
      const response=await fetch(url,{method:'POST',headers,signal:controller.signal,body:JSON.stringify({
        contents:[{role:'user',parts:[{text:`Use Google Search for today's Saudi Arabian market price of hot-rolled mild/carbon steel plate, thicknesses 5.80 mm and 6.80 mm. Today in Riyadh is ${date}. SAR per metric tonne, excluding 15% VAT and delivery. Search Arabic and English suppliers/market sources. Each exact-thickness price must have evidence explicitly dated today. Never substitute rebar, scrap, galvanized steel, another thickness or old/monthly prices. Do not invent or extrapolate. Return null if unavailable. Return only JSON, no markdown: {"currency":"SAR","unit":"tonne","vatIncluded":false,"prices":[{"thickness":"5.80","price":null,"date":null},{"thickness":"6.80","price":null,"date":null}]}. Replace null only with sourced today's prices and YYYY-MM-DD dates. Ground the answer with source citations.`}]}],
        tools:[{google_search:{}}],generationConfig:{maxOutputTokens:2048,temperature:0.1}
      })});
      if(!response.ok)throw await requestError(response);
      const result=parseResult(await response.json(),date);
      try{sessionStorage.setItem(cacheKey,JSON.stringify(result));}catch{}
      return result;
    }finally{clearTimeout(timeout);}
  }
  window.StockFlowSteelPricing={suggest({refresh=false}={}){
    if(pending)return pending;
    if(!refresh){try{const cached=JSON.parse(sessionStorage.getItem(cacheKey)||'null');if(cached?.date===today()&&Array.isArray(cached.prices))return Promise.resolve(cached);}catch{}}
    pending=request().finally(()=>{pending=null;});
    return pending;
  }};
})();
