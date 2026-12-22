const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('js/app.js','utf8');
function setup(){
 const fields={},field=id=>fields[id]||(fields[id]={value:'',textContent:'',style:{},checked:false});
 const notices=[],encodes=[];
 const ctx={document:{getElementById:field},lang:'ar',STR:{ar:{modal:{cancel:'إلغاء'}}},userEditIdx:-1,userPermDirty:false,userSignatureData:null,
 usersData:[{name:'Test User',email:'test@example.com',role:'employee',dept:'Office',deptAr:'المكتب',password:'stored-encoded-value',permissions:['dashboard'],signature:null}],
 isRootUser:()=>true,showToast:t=>notices.push(t),showSuccessCheck(){},closeUserModal(){},readUserPerms:()=>['dashboard','inventory'],syncUsers(){},syncLoginUsers(){},
 encodePW:value=>{encodes.push(value);return 'encoded:'+value;},setUserSignaturePreview(){},renderUserPermsGrid(){},defaultPermsForRole:()=>['dashboard']};
 vm.createContext(ctx);
 vm.runInContext(source.slice(source.indexOf('function openUserModal('),source.indexOf('function renderUserPermsGrid(')),ctx);
 vm.runInContext(source.slice(source.indexOf('async function saveUser('),source.indexOf('async function deleteUser(')),ctx);
 return{ctx,field,notices,encodes};
}
test('editing opens a blank optional password and saves profile changes without replacing the existing credential',async()=>{
 const {ctx,field,encodes,notices}=setup();ctx.openUserModal(0);
 assert.equal(field('userInputPassword').value,'');assert.equal(field('userInputPassword').required,false);
 assert.match(field('userLblPassword').textContent,/اختيارية/);
 field('userInputName').value='Updated User';field('userDept').value='New department';
 await ctx.saveUser();assert.equal(notices.length,0);assert.equal(ctx.usersData[0].name,'Updated User');assert.equal(ctx.usersData[0].dept,'New department');
 assert.equal(ctx.usersData[0].password,'stored-encoded-value');assert.equal(encodes.length,0);
 delete ctx.usersData[0].password;await ctx.saveUser();assert.equal(Object.hasOwn(ctx.usersData[0],'password'),false);
});
test('new users still require a password, while an explicitly entered edit password is encoded once',async()=>{
 const {ctx,field,encodes,notices}=setup();ctx.openUserModal();assert.equal(field('userInputPassword').required,true);
 field('userInputName').value='New User';field('userInputEmail').value='new@example.com';
 await ctx.saveUser();assert.equal(ctx.usersData.length,1);assert.equal(notices.length,1);assert.equal(encodes.length,0);
 field('userInputPassword').value='test-new-password';await ctx.saveUser();assert.equal(ctx.usersData.length,2);assert.equal(ctx.usersData[0].password,'encoded:test-new-password');
 ctx.openUserModal(1);field('userInputPassword').value='test-replacement';await ctx.saveUser();assert.equal(ctx.usersData[1].password,'encoded:test-replacement');assert.deepEqual(encodes,['test-new-password','test-replacement']);
});
