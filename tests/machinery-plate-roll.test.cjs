const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('assets/machinery/plate-roll.html','utf8');
const data=name=>JSON.parse(html.match(new RegExp('const '+name+'=(.*);\\n'))[1]);
const context={P:data('P'),modes:data('modes')};vm.createContext(context);
const model=vm.runInContext(html.slice(html.indexOf('const C='),html.indexOf("const canvas=el('canvas')"))+';({scene,decals})',context);
test('plate roller has three catalogue-sized barrels and valid selectable meshes',()=>{
 for(const [id,diameter] of [['toproll',.240],['frontroll',.220],['rearroll',.220]]){
  const g=model.scene.machine[id];assert.ok(Math.abs(g.max[0]-g.min[0]-3.100)<1e-9);assert.ok(Math.abs(g.max[1]-g.min[1]-diameter)<1e-9);
 }
 for(const [mode,ids] of Object.entries(context.modes)){
  assert.deepEqual(Object.keys(model.scene[mode]).sort(),ids.slice().sort());
  for(const id of ids){const g=model.scene[mode][id];assert.ok(g.verts.length>=90);assert.equal(g.verts.length%30,0);assert.ok(g.verts.every(Number.isFinite));assert.ok(g.min.every((n,i)=>Number.isFinite(n)&&g.max[i]>n));}
 }
});
test('console uses the original photograph; separate table and unverified OEM parts stay distinct',()=>{
 assert.ok(model.decals.machine.some(d=>d.id==='console'&&d.photoKey==='control'&&d.text===''));
 assert.deepEqual(context.modes.consumables,['feedtable']);
 assert.ok(!context.modes.machine.includes('feedtable'));
 for(const photo of Object.values(data('photos')))assert.ok(fs.existsSync('assets/machinery/'+photo.src));
 for(const p of Object.values(context.P))assert.equal(p.pn,null);
 assert.match(html,/3R HS 30-240/);assert.match(html,/2011/);assert.match(html,/210284/);
});
