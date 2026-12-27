// Local, read-only carving of contiguous file candidates. No backend requests.
(() => {
  const block = 1024 * 1024, limit = 64 * block;
  const types = [
    ['png',[137,80,78,71,13,10,26,10],[0,0,0,0,73,69,78,68,174,66,96,130]],
    ['jpg',[255,216,255],[255,217]],
    ['pdf',[37,80,68,70,45],[37,37,69,79,70]]
  ];
  function find(bytes, pattern, from) {
    for(let i=bytes.indexOf(pattern[0],from); i>=0; i=bytes.indexOf(pattern[0],i+1))
      if(pattern.every((b,k)=>bytes[i+k]===b)) return i;
    return -1;
  }
  async function scan(file, active, found, progress) {
    const states=types.map(()=>({start:-1,next:0}));
    for(let offset=0;offset<file.size && active();offset+=block){
      const base=Math.max(0,offset-11);
      const bytes=new Uint8Array(await file.slice(base,offset+block).arrayBuffer());
      if(!active()) return;
      types.forEach(([ext,head,tail],k)=>{
        const state=states[k];
        while(active()){
          const open=state.start>=0, pattern=open?tail:head;
          const i=find(bytes,pattern,Math.max(0,state.next-base));
          if(open && base+(i<0?bytes.length:i+tail.length)-state.start>limit){
            state.start=-1;
            continue;
          }
          if(i<0) break;
          state.next=base+i+pattern.length;
          if(!open) state.start=base+i;
          else {
            found(ext,state.start,file.slice(state.start,state.next));
            state.start=-1;
          }
        }
      });
      progress(Math.min(file.size,offset+block));
    }
  }
  if(typeof module!=='undefined' && module.exports){module.exports=scan;return;}
  SG.router.register('recovery',view=>{
    view.innerHTML=`
    <style>
    #rescue{max-width:880px;line-height:1.55}
    #rescue section{border:1px solid #8099aa55;border-radius:16px;padding:20px;margin:18px 0}
    #rescue h2{margin:0 0 8px;font-size:19px}
    #rescue button,#rescue select{font:inherit;border:1px solid #82989966;border-radius:8px;padding:7px 12px;margin:5px 5px 5px 0;background:#183744;color:#fff;cursor:pointer}
    #rescue button:disabled{opacity:.5;cursor:default}
    #rescue button:hover:enabled{background:#216151}
    #rescue progress{width:100%;accent-color:#58bd99}
    #rescue label{display:inline-block;margin-right:12px}
    #rescue code{display:block;overflow-wrap:anywhere;padding:10px;background:#8199aa20}
    #rescue p{margin:10px 0}
    </style>
    <div id="rescue">
    <strong>Stop using the original drive.</strong> Save to a different physical device. Avoid installing tools on the affected disk. If it clicks or disconnects, stop and seek specialist help.
    <section><h2>Recover from a disk image</h2>
    <p>Choose an existing raw copy (.img, .dd or .raw). Scanning stays on this computer. Finds up to 500 contiguous PNG, JPEG and PDF candidates up to 64 MiB each, including existing files. Names and completeness cannot be verified.</p>
    <input type="file" accept=".img,.dd,.raw,.bin" aria-label="Raw disk image">
    <button id="scan" disabled>Scan image</button><button id="stop" disabled>Stop</button>
    <progress value="0" max="1"></progress><p role="status"></p>
    <p>Check the destination before saving. Scan recovered files for malware before opening.</p>
    <div id="hits"></div></section>
    <section><h2>Recover from a Windows drive</h2>
    <p>Use Microsoft's Windows File Recovery on a healthy local drive. Regular is for recently deleted files on NTFS. Choose Extensive for formatted drives, FAT or exFAT.</p>
    <label>Lost files on <select id="src"></select></label>
    <label>Save to <select id="dst"></select></label>
    <select aria-label="Mode" id="mode"><option>Extensive</option><option>Regular</option></select>
    <select aria-label="Files" id="kind"><option value="">All files</option><option value="jpg png jpeg">Photos</option><option value="pdf docx xlsx">Documents</option><option value="mp4 mov">Videos</option></select>
    <code></code>
    <p>Verify the letters in File Explorer. Run the command in Windows File Recovery and confirm there. SentivoGuard does not run it automatically.</p>
    <a style="color:inherit;text-decoration:underline" target="_blank" rel="noopener" href="https://support.microsoft.com/en-us/windows/experience/backup-recovery/windows-file-recovery">Microsoft instructions and download ↗</a>
    </section></div>`;
    const root=view.querySelector('#rescue'), $=s=>root.querySelector(s);
    const input=$('input'), start=$('#scan'), stop=$('#stop'), status=$('[role=status]'), hits=$('#hits');
    let running=false;
    input.onchange=()=>{
      start.disabled=!input.files[0]?.size;
      hits.replaceChildren(); status.textContent=''; $('progress').value=0;
    };
    stop.onclick=()=>{running=false;stop.disabled=true;};
    start.onclick=async()=>{
      const file=input.files[0];
      let count=0;
      running=true; input.disabled=start.disabled=true; stop.disabled=false;
      hits.replaceChildren(); status.textContent='Scanning…';
      $('progress').max=file.size; $('progress').value=0;
      try{
        await scan(file,()=>running && root.isConnected && count<500,(ext,offset,data)=>{
          count++;
          const name='recovered-'+offset+'.'+ext;
          const row=document.createElement('div'), save=document.createElement('button');
          save.textContent='Save to folder';
          const note=document.createElement('span');
          row.append(save,name+' · '+data.size.toLocaleString()+' bytes ',note);
          hits.append(row);
          save.onclick=async()=>{
            save.disabled=true;
            try{
              const directory=await window.showDirectoryPicker({mode:'readwrite'});
              const output='recovered-'+crypto.randomUUID()+'.'+ext;
              const handle=await directory.getFileHandle(output,{create:true});
              if((await handle.getFile()).size>0){note.textContent='Choose a new filename.';return;}
              const out=await handle.createWritable();
              try{await out.write(data);await out.close();}
              catch(err){await out.abort().catch(()=>{});throw err;}
              note.textContent='Saved as '+output;
            }catch(err){note.textContent=err.name==='AbortError'?'Cancelled':'Cannot save. Use a writable destination in the desktop app.';}
            finally{save.disabled=false;}
          };
        },n=>{$('progress').value=n;status.textContent=Math.floor(100*n/file.size)+'% · '+count+' candidates';});
        status.textContent=(count===500?'Result limit reached':running?'Finished':'Stopped')+' · '+count+' candidates';
      }catch{status.textContent='Read failed. Stop using the drive and check the image.';}
      finally{running=false;input.disabled=start.disabled=false;stop.disabled=true;}
    };
    for(const select of [$('#src'),$('#dst')]){
      select.add(new Option('Choose',''));
      for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') select.add(new Option(letter+':',letter+':'));
    }
    function command(){
      const src=$('#src').value,dst=$('#dst').value;
      const filters=$('#kind').value.split(' ').filter(Boolean).map(x=>' /n *.'+x).join('');
      $('code').textContent=!src||!dst?'Choose both drives.':src===dst?'Choose a different destination drive.':
        'winfr '+src+' '+dst+' /'+$('#mode').value.toLowerCase()+filters;
    }
    root.querySelectorAll('select').forEach(s=>s.onchange=command);
    command();
  },{title:'Data Recovery',sub:'Disk images and Windows drives'});
})();
