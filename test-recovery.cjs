const scan=require('./js/recovery.js'), assert=require('node:assert/strict');
(async()=>{
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
 const jpg=Buffer.from([255,216,255,224,1,2,255,217]),pdf=Buffer.from('%PDF-1.4\nexample\n%%EOF');
 for(const n of [0,1048573,1048576-png.length+5]){
   const file=new Blob([Buffer.alloc(n),png,jpg,pdf,pdf,'%PDF-truncated']);
   const results=[];
   await scan(file,()=>true,(ext,start,blob)=>results.push({ext,start,blob}),()=>{});
   assert.deepEqual(results.map(r=>r.ext),['png','jpg','pdf','pdf']);
   assert.equal(results[0].start,n);
   for(const [i,b] of [png,jpg,pdf,pdf].entries()) assert.deepEqual(Buffer.from(await results[i].blob.arrayBuffer()),b);
   await scan(file,()=>false,assert.fail,assert.fail);
 }
 console.log('Recovery fixtures passed');
})().catch(err=>{console.error(err);process.exitCode=1;});

// Exercise route handlers with an in-memory directory and minimal DOM.
const vm=require('node:vm');
(async()=>{
 const nodes={},node=()=>({children:[],value:'',add(){},replaceChildren(){this.children=[]},append(...children){this.children.push(...children)}});
 const get=s=>nodes[s]??=node();
 const root={isConnected:true,querySelector:get,querySelectorAll:()=>['#src','#dst','#mode','#kind'].map(get)};
 let saved;
 const directory={getFileHandle:async()=>({getFile:async()=>({size:0}),createWritable:async()=>({write:async data=>saved=data,close:async()=>{}})})};
 vm.runInNewContext(require('node:fs').readFileSync(__dirname+'/js/recovery.js','utf8'),{
   SG:{router:{register:(_,fn)=>fn({querySelector:()=>root})}},Option:function(){},document:{createElement:node},
   window:{showDirectoryPicker:async()=>directory},crypto:require('node:crypto')
 });
 get('#src').value=get('#dst').value='C:';
 get('#src').onchange();
 assert.match(get('code').textContent,/different/);
 get('#dst').value='E:';get('#mode').value='Extensive';get('#kind').value='jpg png jpeg';
 get('#dst').onchange();
 assert.equal(get('code').textContent,'winfr C: E: /extensive /n *.jpg /n *.png /n *.jpeg');
 get('input').files=[new Blob(['junk%PDF-1.4 example%%EOFjunk'])];
 get('input').onchange();
 await get('#scan').onclick();
 await get('#hits').children[0].children[0].onclick();
 assert.equal(await saved.text(),'%PDF-1.4 example%%EOF');
 console.log('Wizard and mock folder export passed');
})().catch(err=>{console.error(err);process.exitCode=1;});
