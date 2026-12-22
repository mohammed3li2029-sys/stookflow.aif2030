const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('assets/machinery/press-brake.html','utf8');
const data=name=>JSON.parse(html.match(new RegExp('const '+name+'=(.*);\\n'))[1]);
const engine=html.slice(html.indexOf('const C='),html.indexOf("const canvas=el('canvas')"));
const context={P:data('P'),modes:data('modes')};
vm.createContext(context);
const model=vm.runInContext(engine+';({scene,decals})',context);

test('press brake meshes retain every photographed component across the four views',()=>{
 for(const [mode,ids] of Object.entries(context.modes)){
  assert.deepEqual(Object.keys(model.scene[mode]).sort(),ids.slice().sort());
  for(const id of ids){
   const g=model.scene[mode][id];
   assert.ok(g.verts.length>=90,id+' must have actual triangles');
   assert.equal(g.verts.length%30,0);
   assert.ok(g.verts.every(Number.isFinite),id+' has finite coordinates and normals');
   assert.ok(g.min.every((n,i)=>Number.isFinite(n)&&g.max[i]>n));
  }
 }
 assert.equal(Object.keys(model.scene.machine).length,15);
});

test('reference photos exist and unverified numbers are not presented as OEM parts',()=>{
 for(const photo of Object.values(data('photos')))assert.ok(fs.existsSync('assets/machinery/'+photo.src));
 for(const p of Object.values(context.P))assert.equal(p.pn,null);
 assert.match(html,/WE67K-125T3200/);
 assert.match(html,/WC67K.*ليس كتالوج قطع مطابقًا/);
 assert.match(html,/Not verified/);
});
