/* Geometry for rectangular and parallel-sided, angled-front structures.
   Steel weights retain the calculator's empirical section/load factors.
   For the angled front, frames interpolate between the angled front and
   straight rear; the wider side controls the maximum frame spacing. */
function structureGeometry({shape='rectangle',S,L,L1=L,L2=L,H,B,slope,ps,gs,ST,load='normal'}){
  const angled=shape==='trapezoid';
  const left=angled?L1:L,right=angled?L2:L;
  const equivalent=angled?(left+right)/2:L,longest=Math.max(left,right);
  const valid=[S,H,B,left,right].every(v=>Number.isFinite(v)&&v>0);
  const rise=S/2*slope,rl=Math.hypot(S/2,rise);
  const n=valid?Math.max(2,Math.ceil((angled?longest:L)/B-1e-9)+1):2;
  const bay=valid?(angled?longest:L)/(n-1):0;
  const mult=ST.loads[load],factor=mult*Math.pow(Math.max(bay,.1)/6,ST.bayExp);
  const wMain=(ST.frameA*S+ST.frameB)*factor;
  const lenCols=n*2*H,cntP=Math.max(2,Math.floor(rl/ps)+1),rowsG=Math.max(1,Math.floor(H/gs));
  const frontLength=Math.hypot(S,left-right);
  let lenRaf=n*2*rl,wCols=lenCols*wMain,wRaf=lenRaf*wMain*ST.rafterFactor;
  if(angled){
    lenRaf=0;wCols=0;wRaf=0;
    const samples=Math.min(n,1000);
    for(let i=0;i<samples;i++){
      const skew=(left-right)*(1-i/(samples-1));
      const span=Math.hypot(S,skew),rafter=Math.hypot(S/2,rise,skew/2);
      const section=(ST.frameA*span+ST.frameB)*factor;
      lenRaf+=2*rafter;wCols+=2*H*section;wRaf+=2*rafter*section*ST.rafterFactor;
    }
    lenRaf*=n/samples;wCols*=n/samples;wRaf*=n/samples;
  }
  const conn=(wCols+wRaf)*ST.connPct;
  const lenPur=cntP*2*equivalent,wPur=lenPur*ST.purlinKg;
  const perimeter=left+right+S+frontLength;
  const lenGir=angled?rowsG*perimeter:2*rowsG*L+2*rowsG*S,wGir=lenGir*ST.girtKg;
  const brace=(wCols+wRaf+wPur+wGir)*ST.bracePct;
  const steel=wCols+wRaf+conn+wPur+wGir+brace;
  const area=angled?S*(left+right)/2:S*L;
  const roofArea=angled?area*Math.hypot(1,slope):2*rl*L;
  const wallArea=angled?H*perimeter+(S+frontLength)*rise/2:2*H*L+2*(H*S+S*rise/2);
  return {valid,shape,angled,S,H,L:equivalent,L1:left,L2:right,longest,rise,rl,n,bay,cntP,rowsG,frontLength,perimeter,
    lenCols,lenRaf,lenPur,lenGir,wCols,wRaf,conn,wPur,wGir,brace,steel,area,roofArea,wallArea};
}

// Rendering only. The entered steel height is drawn above this visual base.
function structurePreviewWallHeight(p){return p.masonry?Math.max(0,Math.min(20,Number(p.wallHeight)||0)):0;}
function drawStructureMasonry(p,P){
  const h=structurePreviewWallHeight(p);if(!h)return '';
  const S=Math.max(p.S,.1),angled=p.shape==='trapezoid';
  const left=Math.max(angled?p.L1:p.L,.1),right=Math.max(angled?p.L2:p.L,.1),rear=Math.max(left,right);
  const front=x=>angled?rear-(left+(right-left)*x/S):0;
  const points=vertices=>vertices.map(v=>P(...v).map(n=>n.toFixed(1)).join(',')).join(' ');
  const face=(vertices,color)=>{const pts=points(vertices);return `<polygon points="${pts}" fill="${color}" stroke="#7f8985" stroke-width=".8"/><polygon points="${pts}" fill="url(#structure-masonry-joints)"/>`;};
  let walls=face([[0,-h,rear],[S,-h,rear],[S,0,rear],[0,0,rear]],'#c1c8c3');
  for(const x of [0,S])walls+=face([[x,-h,front(x)],[x,-h,rear],[x,0,rear],[x,0,front(x)]],x?'#a5afaa':'#b5bfb8');
  // Leave a central doorway, as in the supplied reference.
  for(const [a,b]of [[0,S*.36],[S*.64,S]])walls+=face([[a,-h,front(a)],[b,-h,front(b)],[b,0,front(b)],[a,0,front(a)]],'#b8c1ba');
  const cap=(a,b)=>{const x=P(...a),y=P(...b);return `<line x1="${x[0].toFixed(1)}" y1="${x[1].toFixed(1)}" x2="${y[0].toFixed(1)}" y2="${y[1].toFixed(1)}" stroke="#d7dcd7" stroke-width="3"/>`;};
  walls+=cap([0,0,front(0)],[0,0,rear])+cap([S,0,front(S)],[S,0,rear]);
  for(const [a,b]of [[0,S*.36],[S*.64,S]])walls+=cap([a,0,front(a)],[b,0,front(b)]);
  return `<g class="structure-masonry" data-preview-only="masonry" data-wall-height="${h.toFixed(2)}"><defs><pattern id="structure-masonry-joints" width="24" height="16" patternUnits="userSpaceOnUse"><path d="M0 0H24M0 8H24M0 16H24M12 0V8M0 8V16M24 8V16" fill="none" stroke="#77857b" stroke-opacity=".48" stroke-width=".7"/></pattern></defs>${walls}</g>`;
}
function drawAngledStructure(p){
  const S=Math.max(p.S,.1),H=Math.max(p.H,.01),L1=Math.max(p.L1,.1),L2=Math.max(p.L2,.1),R=Math.max(p.rise,0);
  const longest=Math.max(L1,L2),dx=Math.cos(Math.PI/6)*.4,dy=Math.sin(Math.PI/6)*.4;
  const base=structurePreviewWallHeight(p),wt=S+longest*dx,ht=base+H+R+longest*dy,s=Math.min(425/wt,195/ht);
  const ox=(560-wt*s)/2,oy=(300+ht*s)/2-14;
  const P=(x,y,z)=>[ox+(x+z*dx)*s,oy-(base+y+z*dy)*s];
  const front=x=>longest-(L1+(L2-L1)*x/S);
  const Z=(x,t)=>front(x)+(longest-front(x))*t;
  const f=n=>n.toFixed(1),points=pts=>pts.map(q=>q.map(f).join(',')).join(' ');
  const line=(a,b,w=1.6,o=1,dash='')=>`<line class="ln" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke-width="${w}" stroke-opacity="${o}" ${dash?`stroke-dasharray="${dash}"`:''}/><line class="hit" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}"/>`;
  const panel=(pts,fill,opacity)=>`<polygon points="${points(pts)}" fill="${fill}" fill-opacity="${opacity}" stroke="#6b7f96" stroke-opacity=".35" stroke-width=".8"/>`;
  const n=Math.max(2,Math.min(Math.round(p.n),16)),roofY=x=>H+R*(1-Math.abs(x-S/2)/(S/2));
  let cols='',raf='',conn='',pur='',gir='',brc='',cl='';
  for(let i=n-1;i>=0;i--){
    const t=i/(n-1),opacity=1-.5*t;
    const a=P(0,0,Z(0,t)),b=P(S,0,Z(S,t)),c=P(0,H,Z(0,t)),d=P(S,H,Z(S,t)),ridge=P(S/2,H+R,Z(S/2,t));
    cols+=line(a,c,2.6,opacity)+line(b,d,2.6,opacity);
    raf+=line(c,ridge,2.4,opacity)+line(ridge,d,2.4,opacity);
    conn+=[a,b].map(q=>`<rect x="${f(q[0]-3.5)}" y="${f(q[1]-1)}" width="7" height="3" rx="1" fill="#566478" opacity="${opacity}"/>`).join('');
    conn+=[c,d,ridge].map(q=>`<circle cx="${f(q[0])}" cy="${f(q[1])}" r="2.6" fill="#fff" stroke="#566478" stroke-width="1.2" opacity="${opacity}"/>`).join('');
  }
  const count=Math.max(2,Math.min(Math.round(p.cntP),10));
  for(let side=0;side<2;side++)for(let k=0;k<count;k++){
    const u=k/(count-1),x=side?S-u*S/2:u*S/2;
    pur+=line(P(x,roofY(x),front(x)),P(x,roofY(x),longest),1.2,.8);
  }
  const rows=Math.max(1,Math.min(Math.round(p.rowsG),8));
  for(let r=1;r<=rows;r++){
    const y=r*H/(rows+1);
    gir+=line(P(0,y,front(0)),P(0,y,longest),1.1,.6)+line(P(S,y,front(S)),P(S,y,longest),1.1,.8);
    gir+=line(P(0,y,front(0)),P(S,y,front(S)),1.1,.7)+line(P(0,y,longest),P(S,y,longest),1.1,.4);
  }
  const t1=1/(n-1);
  brc+=line(P(S,0,Z(S,0)),P(S,H,Z(S,t1)),1.2,.9,'5 3')+line(P(S,H,Z(S,0)),P(S,0,Z(S,t1)),1.2,.9,'5 3');
  brc+=line(P(S,H,Z(S,0)),P(S/2,H+R,Z(S/2,t1)),1.2,.9,'5 3')+line(P(S/2,H+R,Z(S/2,0)),P(S,H,Z(S,t1)),1.2,.9,'5 3');
  if(p.clad){
    const roof=panel([P(0,H,front(0)),P(0,H,longest),P(S/2,H+R,longest),P(S/2,H+R,front(S/2))],'#a1c1dc',.38)+
      panel([P(S,H,front(S)),P(S,H,longest),P(S/2,H+R,longest),P(S/2,H+R,front(S/2))],'#81aacd',.48);
    let walls='';
    if(p.coverage==='full'){
      walls=[0,S].map(x=>panel([P(x,0,front(x)),P(x,0,longest),P(x,H,longest),P(x,H,front(x))],'#aebfbd',.36)).join('');
      walls+=[0,1].map(t=>panel([P(0,0,Z(0,t)),P(S,0,Z(S,t)),P(S,H,Z(S,t)),P(S/2,H+R,Z(S/2,t)),P(0,H,Z(0,t))],'#b9c9c5',.30)).join('');
    }
    cl=(walls?`<g class="part" data-part="clad-walls" data-cladding="walls">${walls}</g>`:'')+`<g class="part" data-part="clad-roof" data-cladding="roof">${roof}</g>`;
  }
  const ground=`<polygon class="structure-ground-shadow" points="${points([P(-.6,-base,front(0)-.6),P(S+.6,-base,front(S)-.6),P(S+.6,-base,longest+.6),P(-.6,-base,longest+.6)])}" fill="#9da8b5" fill-opacity=".09"/>`;
  const dim=(a,b,label,off)=>{
    const x=[a[0]+off[0],a[1]+off[1]],y=[b[0]+off[0],b[1]+off[1]],angle=Math.atan2(y[1]-x[1],y[0]-x[0])*180/Math.PI;
    return `<g class="dim"><path d="M${a.map(f).join(' ')}L${x.map(f).join(' ')}L${y.map(f).join(' ')}L${b.map(f).join(' ') }"/><text transform="translate(${f((x[0]+y[0])/2)} ${f((x[1]+y[1])/2-6)}) rotate(${f(angle)})">${label}</text></g>`;
  };
  const dims=dim(P(0,-base,front(0)),P(0,-base,longest),fmt(L1)+' m',[-22,5])+dim(P(S,-base,front(S)),P(S,-base,longest),fmt(L2)+' m',[24,10])+
    dim(P(0,-base,longest),P(S,-base,longest),fmt(S)+' m',[0,-20])+dim(P(0,0,front(0)),P(0,H,front(0)),fmt(p.H)+' m',[-36,0]);
  return ground+(base?'':dims)+drawStructureMasonry(p,P)+cl+`<g class="part" data-part="girts">${gir}</g><g class="part" data-part="purlins">${pur}</g><g class="part" data-part="brace">${brc}</g><g class="part" data-part="rafters">${raf}</g><g class="part" data-part="cols">${cols}</g><g class="part" data-part="conn">${conn}</g>`+(base?dims:'');
}
