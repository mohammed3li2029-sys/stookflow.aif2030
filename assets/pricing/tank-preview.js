/* Orthographic cylinder with a fixed camera and light, sized from pricing inputs. */
window.renderPricingTank=function({length,diameter,thickness,manholes,headCode,english}){
  const svg=document.getElementById('tankModel');
  const radius=diameter/2;
  const modelLength=Math.max(.1,length);
  const scale=Math.min(410/(modelLength*.9+diameter*.55),255/(diameter*1.35+modelLength*.4));
  const project=(x,y,z)=>[250+(x*.9+z*.55)*scale,151+(-x*.4-y*.85+z*.32)*scale];
  const point=(x,y,z)=>project(x,y,z).map(value=>value.toFixed(2)).join(',');
  const ring=(x,r=radius)=>Array.from({length:97},(_,i)=>{
    const angle=i*Math.PI*2/96;
    return point(x,Math.cos(angle)*r,Math.sin(angle)*r);
  });
  const strips=Array.from({length:96},(_,i)=>{
    const a=i*Math.PI*2/96,b=(i+1)*Math.PI*2/96,mid=(a+b)/2;
    const light=Math.max(0,Math.cos(mid)*.7+Math.sin(mid)*.5);
    const shine=Math.pow(Math.max(0,Math.cos(mid-.5)),24)*29;
    const shade=Math.round(77+light*76+shine);
    const color=`rgb(${shade},${shade},${shade})`;
    const points=[point(-modelLength/2,Math.cos(a)*radius,Math.sin(a)*radius),point(modelLength/2,Math.cos(a)*radius,Math.sin(a)*radius),point(modelLength/2,Math.cos(b)*radius,Math.sin(b)*radius),point(-modelLength/2,Math.cos(b)*radius,Math.sin(b)*radius)];
    return {depth:Math.cos(mid)*.508+Math.sin(mid)*.765,markup:`<polygon points="${points.join(' ')}" fill="${color}" stroke="${color}" stroke-width=".4"/>`};
  }).sort((a,b)=>a.depth-b.depth);
  const front=ring(-modelLength/2);
  const box=(x1,x2,y1,y2,z1,z2)=>{
    const face=(vertices,fill)=>`<polygon points="${vertices.map(v=>point(...v)).join(' ')}" fill="${fill}" stroke="#404040" stroke-width=".65" stroke-linejoin="round"/>`;
    return face([[x1,y1,z1],[x2,y1,z1],[x2,y2,z1],[x1,y2,z1]],'#666')+
      face([[x1,y1,z2],[x2,y1,z2],[x2,y2,z2],[x1,y2,z2]],'#727272')+
      face([[x1,y2,z1],[x2,y2,z1],[x2,y2,z2],[x1,y2,z2]],'#aaa')+
      face([[x1,y1,z1],[x1,y1,z2],[x1,y2,z2],[x1,y2,z1]],'#8b8b8b');
  };
  const supportWidth=Math.min(.24,modelLength*.09);
  const supports=[modelLength*.36,-modelLength*.36].map(x=>{
    const y=-radius*1.43;
    return box(x-supportWidth,x+supportWidth,y,y+.055,-radius*.98,radius*.98)+
      box(x-supportWidth*.6,x+supportWidth*.6,y+.055,-radius*.63,-radius*.83,-radius*.65)+
      box(x-supportWidth*.35,x+supportWidth*.35,y+.055,-radius*.96,-radius*.65,radius*.65)+
      box(x-supportWidth*.6,x+supportWidth*.6,y+.055,-radius*.63,radius*.65,radius*.83);
  }).join('');
  const seams=[-.25,0,.25].map(fraction=>{
    const points=Array.from({length:65},(_,i)=>{
      const angle=-.586+i*Math.PI/64;
      return point(modelLength*fraction,Math.cos(angle)*radius*1.002,Math.sin(angle)*radius*1.002);
    });
    return `<polyline points="${points.join(' ')}" fill="none" stroke="#383838" stroke-width="1"/><polyline points="${points.join(' ')}" transform="translate(1,0)" fill="none" stroke="#eee" stroke-opacity=".4" stroke-width=".6"/>`;
  }).join('');
  const holes=Array.from({length:Math.min(manholes,12)},(_,i)=>{
    const x=manholes===1?modelLength*.16:-modelLength/2+modelLength*(i+1)/(Math.min(manholes,12)+1);
    const r=Math.min(.36,radius*.30,modelLength/(Math.min(manholes,12)+1)*.3);
    const height=r*.65;
    const rim=(y,size=r)=>Array.from({length:49},(_,j)=>{const a=j*Math.PI*2/48;return point(x+Math.cos(a)*size,y,Math.sin(a)*size);});
    const bottom=rim(radius*.98),top=rim(radius+height);
    const lid=rim(radius+height+.025,r*1.13);
    const bolts=[0,Math.PI*.67,Math.PI*1.33].map(angle=>{
      const [bx,by]=project(x+Math.cos(angle)*r*.7,radius+height+.05,Math.sin(angle)*r*.7);
      return `<rect x="${bx-1.4}" y="${by-3}" width="2.8" height="4" rx=".5" fill="#aaa" stroke="#333" stroke-width=".5"/><ellipse cx="${bx}" cy="${by-3}" rx="2.3" ry="1.1" fill="#ccc" stroke="#333" stroke-width=".5"/>`;
    }).join('');
    const vent=project(x,radius+height+.05,0);
    return `<polygon points="${bottom.join(' ')}" fill="#666"/><path d="M${bottom[0]} L${top[0]} ${top.slice(1,25).map(p=>'L'+p).join(' ')} L${bottom[24]} Z" fill="url(#neckSteel)" stroke="#333" stroke-width=".7"/><polygon points="${lid.join(' ')}" fill="#b5b5b5" stroke="#333" stroke-width="1"/>${bolts}<path d="M${vent[0]},${vent[1]} v-${r*scale*.9} q0,-5 6,-6 q5,-2 5,2" fill="none" stroke="#333" stroke-width="4" stroke-linecap="round"/><path d="M${vent[0]-.6},${vent[1]-1} v-${r*scale*.9} q0,-4 6,-5" fill="none" stroke="#aaa" stroke-width="2" stroke-linecap="round"/>`;
  }).reverse().join('');
  const left=project(-modelLength/2,-radius,0),right=project(modelLength/2,-radius,0);
  const dimensionY=Math.max(left[1],right[1])+radius*scale*.43+24;
  const center=project(-modelLength/2,0,0),top=project(-modelLength/2,radius,0),bottom=project(-modelLength/2,-radius,0);
  const dimensionX=center[0]-radius*scale*.55-24;
  svg.innerHTML=`<defs>
    <radialGradient id="tankFace" cx="30%" cy="22%" r="85%"><stop stop-color="#aaa"/><stop offset=".48" stop-color="#929292"/><stop offset="1" stop-color="#747474"/></radialGradient>
    <linearGradient id="neckSteel"><stop stop-color="#555"/><stop offset=".4" stop-color="#aaa"/><stop offset="1" stop-color="#666"/></linearGradient>
    <filter id="tankShadow" x="-30%" y="-150%" width="160%" height="400%"><feGaussianBlur stdDeviation="8"/></filter>
  </defs>
  <ellipse cx="250" cy="${Math.max(left[1],right[1])+7}" rx="${Math.min(185,(modelLength*.45+radius*.5)*scale)}" ry="10" fill="#243747" opacity=".19" filter="url(#tankShadow)"/>
  ${supports}
  <polygon points="${ring(modelLength/2).join(' ')}" fill="#777" stroke="#333"/>
  ${strips.map(strip=>strip.markup).join('')}
  ${seams}
  <polygon points="${front.join(' ')}" fill="url(#tankFace)" stroke="#333" stroke-width="1.2"/>
  <polygon points="${ring(-modelLength/2,radius*.992).join(' ')}" fill="none" stroke="#eee" stroke-opacity=".65" stroke-width=".6"/>
  ${holes}
  <g class="tank-dimensions" fill="none" stroke-width="1">
    <path d="M${left[0]},${left[1]+10} V${dimensionY+5} M${right[0]},${right[1]+10} V${dimensionY+5} M${left[0]-4},${dimensionY+4} l8,-8 M${right[0]-4},${dimensionY+4} l8,-8 M${left[0]},${dimensionY} H${right[0]}"/>
    <path d="M${dimensionX+5},${top[1]} H${dimensionX-5} M${dimensionX},${top[1]} V${bottom[1]} M${dimensionX+5},${bottom[1]} H${dimensionX-5}"/>
  </g>
  <g class="tank-dimension-labels" text-anchor="middle" font-size="12" direction="ltr">
    <text x="${(left[0]+right[0])/2}" y="${dimensionY+19}">${length.toFixed(2)} m</text>
    <text transform="translate(${dimensionX-9},${center[1]}) rotate(-90)">Ø ${diameter.toFixed(3)} m</text>
  </g>`;
  document.getElementById('tankThickness').textContent=(english?'Body ':'الجسم ')+thickness.toFixed(2)+' mm';
  document.getElementById('tankHead').textContent=(english?'Heads ':'الصحون ')+headCode+' · 5.80 mm';
};
