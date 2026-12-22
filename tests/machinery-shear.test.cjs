const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('assets/machinery/shear.html','utf8');
const data=name=>JSON.parse(html.match(new RegExp('const '+name+'=(.*);\\n'))[1]);
const context={P:data('P'),modes:data('modes')};vm.createContext(context);
const model=vm.runInContext(html.slice(html.indexOf('const C='),html.indexOf("const canvas=el('canvas')"))+';({scene,decals})',context);
test('shear component meshes are valid and share the same identities in all views',()=>{
 assert.equal(Object.keys(model.scene.machine).length,16);
 for(const [mode,ids] of Object.entries(context.modes)){
  assert.deepEqual(Object.keys(model.scene[mode]).sort(),ids.slice().sort());
  for(const id of ids){const g=model.scene[mode][id];assert.ok(g.verts.length>=90);assert.equal(g.verts.length%30,0);assert.ok(g.verts.every(Number.isFinite));assert.ok(g.min.every((n,i)=>Number.isFinite(n)&&g.max[i]>n));}
 }
});
test('shear references use the supplied photos and do not claim a verified machine identity',()=>{
 for(const photo of Object.values(data('photos')))assert.ok(fs.existsSync('assets/machinery/'+photo.src));
 for(const p of Object.values(context.P)){assert.equal(p.pn,null);assert.equal(p.brand,null);}
 assert.match(html,/manufacturer and model unidentified/);
 assert.match(html,/QC11Y is a similar machine family, not an identification/);
 assert.doesNotMatch(html,/>ESTUN E21<|>125T \/ 3200 mm<|>380V · 60Hz</);
});
