/* Workshop lighting for the three industrial viewers. World units are metres. */
const machineFinish = (() => {
  const projection = `
    vec2 lightUV(vec3 p){return (p.xz + vec2(.46,-.55)*p.y)/10.0 + .5;}
  `;
  const fragment = `
    precision highp float;
    varying vec3 vP,vN,vC;
    varying float vS;
    uniform vec3 uEye,uId,uOffset;
    uniform float uMode,uSelected;
    uniform sampler2D uHeight;
    ${projection}
    float band(float v){return exp(-v*v);}
    float shadow(vec3 p,float bias){
      vec2 uv=lightUV(p);
      float s=0.;
      for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
        vec2 h=texture2D(uHeight,uv+vec2(float(i),float(j))*.00085).rg;
        float delta=dot(h,vec2(6.,6./255.))-1.-p.y;
        s+=smoothstep(bias,bias+.045,delta);
      }
      return s*.04;
    }
    void main(){
      if(uMode==1.){gl_FragColor=vec4(uId,1.);return;}
      if(uMode==2.){gl_FragColor=vec4(vC,.14);return;}
      if(uMode==3.){gl_FragColor=vec4(.09,.13,.18,.21*shadow(vP,.012));return;}
      vec3 e=normalize(uEye-vP),n=normalize(vN);
      if(dot(n,e)<0.)n=-n;
      vec3 key=normalize(vec3(-.46,1.,.55));
      float facing=dot(n,key);
      float shade=shadow(vP,.009+.014/(abs(facing)+.1));
      float metal=smoothstep(.39,.83,vS);
      vec3 r=reflect(-e,n);
      float fresnel=pow(1.-clamp(dot(n,e),0.,1.),4.);
      float sky=.5+.5*n.y;
      float bounce=.52+.25*sky+.15*max(0.,dot(n,normalize(vec3(.85,.35,-.65))));
      float direct=max(facing,0.)*.46;
      vec3 light=vec3(.96,.99,1.04)*bounce+vec3(1.,.965,.90)*direct;
      float strip=band((r.y-.56)*6.)+.55*band((r.y+.27)*12.);
      float side=band((r.x+.75)*10.)*smoothstep(-.2,.4,r.y);
      float shine=pow(max(0.,dot(n,normalize(key+e))),mix(22.,96.,metal));
      vec3 p=vP-uOffset;
      float grain=fract(52.982*fract(dot(floor(p*620.),vec3(.06711,.00583,.0231))))-.5;
      float turned=sin(p.x*87.)*.016+sin(p.x*277.)*.013+sin(p.x*19.)*.035;
      // Broad overhead softbox and a cooler reflection towards the far end.
      float pool=band((p.x+1.1)*.46)*band((p.y-2.)*.64);
      float haze=sin(7.*p.x+sin(13.*p.y))*sin(9.*p.y+3.*p.z);
      vec3 color=vC*light*(.94+.13*pool+grain*.046+turned*metal+.018*haze);
      color+=vec3(.05,.057,.065)*pool*(1.-metal);
      color+=vec3(.94,.97,1.)*((strip+side)*(.032+.27*metal)+shine*.19+fresnel*(.065+.17*metal));
      color*=(1.-shade*.34)*(.75+.25*smoothstep(0.,.35,vP.y));
      color=mix(color,vec3(.14,.53,.99),uSelected*(.022+fresnel*.38));
      gl_FragColor=vec4(color,1.);
    }`;

  // Cache the light-space height map while orbiting a stationary assembly.
  function lighting(gl, makeProgram, program){
    const pass=makeProgram(`attribute vec3 aPos;uniform vec3 uOffset;
      ${projection}
      void main(){vec3 p=aPos+uOffset;gl_Position=vec4(lightUV(p)*2.-1.,1.-(p.y+1.)/3.,1.);}`,
      `precision highp float;void main(){
        float h=(1.-gl_FragCoord.z)*255.;
        gl_FragColor=vec4(floor(h)/255.,fract(h),0.,1.);
      }`,['aPos'],['uOffset']);
    const size=Math.min(1536,gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    const map=gl.createTexture(),fb=gl.createFramebuffer(),depth=gl.createRenderbuffer();
    gl.bindTexture(gl.TEXTURE_2D,map);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.NEAREST);
    for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,size,size);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    const floor=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,floor);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([[-5,-5],[5,-5],[-5,5],[5,5]].flatMap(([x,z])=>[x,-.014,z,0,1,0,0,0,0,0])),gl.STATIC_DRAW);
    gl.useProgram(program.p);
    gl.uniform1i(program.u.uHeight,1);
    let previous='';
    function prepare(groups){
      const key=groups.map(g=>g.index+':'+g.offset.join(',')).join('|');
      if(key===previous)return;
      previous=key;
      gl.useProgram(pass.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.viewport(0,0,size,size);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enableVertexAttribArray(pass.a.aPos);
      for(const g of groups){
        gl.uniform3fv(pass.u.uOffset,g.offset);
        gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);
        gl.vertexAttribPointer(pass.a.aPos,3,gl.FLOAT,false,40,0);
        gl.drawArrays(gl.TRIANGLES,0,g.count);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D,map);
      gl.activeTexture(gl.TEXTURE0);
    }
    return {floor,prepare};
  }

  // Depth-aware contact shading for the Canvas renderer on machines without WebGL.
  function contacts(data,depth,w,h){
    for(let y=5;y<h-5;y++)for(let x=5,i=y*w+x;x<w-5;x++,i++){
      const z=depth[i];
      if(!z)continue;
      let shade=0;
      for(let k=0;k<4;k++){
        const d=k===0?3:k===1?3*w:k===2?4*w+4:4*w-4;
        const a=depth[i+d],b=depth[i-d];
        if(a&&b)shade+=Math.min(.055,Math.max(0,(a+b-2*z)/z*2));
      }
      const f=1-shade;
      data[i*4]*=f;data[i*4+1]*=f;data[i*4+2]*=f;
    }
  }
  return {fragment,lighting,contacts};
})();
