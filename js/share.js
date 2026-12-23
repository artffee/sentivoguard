// Stateless transformations. Never pass file data to the app service, log or store.
(function () {
  function redact(text) {
    let emails = 0, phones = 0;
    const clean = text.replace(/[\p{L}\d._%+-]+@[\p{L}\d.-]+\.[\p{L}]{2,}/gu, () => {
      emails++;
      return "[email]";
    }).replace(/(?<![\p{L}\d])\+?\(?\d(?:[ ().-]{0,3}\d){7,14}(?![\p{L}\d])/gu, () => {
      phones++;
      return "[phone]";
    });
    return {clean, emails, phones};
  }
  function inspect(bytes) {
    const tag = (i,n) => String.fromCharCode(...bytes.subarray(i,i+n));
    const jpg = bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
    const png = bytes[0]===137 && tag(1,3)==="PNG";
    const webp = tag(0,4)==="RIFF" && tag(8,4)==="WEBP";
    if (!jpg && !png && !webp) throw Error("format");
    // Hint only. Independently rebuild the image from decoded pixels.
    const markers = new TextDecoder("latin1").decode(bytes);
    let gps = /GPS(Latitude|Longitude)/i.test(markers);
    let offset = markers.indexOf("Exif\0\0");
    if (offset >= 0) offset += 6;
    else if (png && markers.includes("eXIf")) offset = markers.indexOf("eXIf")+4;
    else if (webp && markers.includes("EXIF")) offset = markers.indexOf("EXIF")+8;
    if (offset >= 0 && offset+8 <= bytes.length) {
      const tiff = new DataView(bytes.buffer,bytes.byteOffset+offset,bytes.length-offset);
      const le = tag(offset,2)==="II";
      const start = tiff.getUint32(4,le);
      if (start+2 <= tiff.byteLength) {
        const count = tiff.getUint16(start,le);
        for (let j=0; j<count && start+14+12*j<=tiff.byteLength; j++)
          if (tiff.getUint16(start+2+12*j,le)===0x8825) gps=true;
      }
    }
    return {gps,metadata:gps || /EXIF|Exif|eXIf|xmpmeta|iTXt|tEXt|zTXt|Photoshop|XMP /.test(markers)};
  }
  if (typeof module !== "undefined") { module.exports={redact,inspect}; return; }

  SG.router.register("share", view => {
    const el = SG.el;
    let generation=0, bg=SG.store.get("linkLanguage","en")==="bg";
    const t=(en,bul)=>bg?bul:en;
    SG.router.cleanup=()=>{generation++};
    function draw() {
      generation++;
      const input=el("input",{type:"file",accept:".jpg,.jpeg,.png,.webp,.txt,.md,.csv",id:"share-file",class:"hidden"});
      const out=el("div",{role:"status",style:"margin-top:16px;line-height:1.55"});
      const note=(s)=>el("p",{class:"card-sub",style:"margin:12px 0;line-height:1.55"},s);
      function download(getBlob,ext) {
        return el("button",{class:"btn btn-primary",id:"share-save",onclick:()=>{
          const a=el("a",{href:URL.createObjectURL(getBlob()),download:"reviewed-copy."+ext});
          a.click();
          setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        }},t("Save a copy","Запази копие"));
      }
      async function review(file) {
        const job=++generation;
        input.value="";
        out.replaceChildren(t("Reviewing locally…","Локална проверка…"));
        try {
          if (!file || !file.size || file.size>20*1024*1024) throw Error();
          if (/\.(txt|md|csv)$/i.test(file.name)) {
            if (file.size>1024*1024) throw Error();
            const text=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());
            if (text.includes("\0")) throw Error();
            const {clean,emails,phones}=redact(text);
            if (job!==generation) return;
            const field=el("textarea",{"aria-label":t("Editable copy","Редактиране на копието"),spellcheck:"false",autocomplete:"off",
              style:"width:100%;height:220px;background:var(--bg-3);color:inherit;padding:12px;resize:vertical"});
            field.value=clean;
            out.replaceChildren(el("h3",{},t("Possible matches replaced","Заменени съвпадения")),
              note(t("Emails","Имейли")+" · "+emails+"     "+t("Phone numbers","Телефони")+" · "+phones),
              note(t("Check the text and edit names, addresses or missed details. Dates and other numbers can match. Exports plain text.",
                "Проверете имената, адресите и пропуснатите данни. Дати и други числа може да са заменени. Записва се текстов файл.")),
              field,download(()=>new Blob([field.value],{type:"text/plain;charset=utf-8"}),"txt"));
            return;
          }
          const info=inspect(new Uint8Array(await file.arrayBuffer()));
          if (job!==generation) return;
          const bitmap=await createImageBitmap(file);
          const canvas=el("canvas");
          try {
            if (job!==generation) return;
            if (bitmap.width*bitmap.height>32000000 || Math.max(bitmap.width,bitmap.height)>16384) throw Error();
            canvas.width=bitmap.width; canvas.height=bitmap.height;
            canvas.getContext("2d").drawImage(bitmap,0,0);
          } finally { bitmap.close(); }
          const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
          if (job!==generation) return;
          if (!blob) throw Error();
          canvas.style.cssText="display:block;max-width:100%;max-height:260px;margin:12px auto";
          out.replaceChildren(el("h3",{},info.gps?t("GPS tag detected","Открит GPS маркер"):info.metadata?
            t("Metadata markers detected","Открити метаданни"):t("No common markers found","Не са открити обичайни маркери")),
            note(t("The new PNG contains a single frame rebuilt from pixels. The original metadata is dropped. Visible text, faces and landmarks remain. Check the preview.",
              "Новият PNG е един кадър от пикселите без изходните метаданни. Текстът, лицата и местата остават видими. Прегледайте копието.")),
            canvas,download(()=>blob,"png"));
        } catch {
          if (job===generation) out.replaceChildren(t("Cannot read this file. Check its format and size. No copy created.",
            "Файлът не може да се прочете. Проверете формата и размера. Няма създадено копие."));
        }
      }
      input.onchange=()=>{if(input.files.length) review(input.files[0]);};
      const zone=el("section",{class:"card",style:"border:1px dashed var(--fg-2);padding:24px",
        ondragover:e=>e.preventDefault(),ondrop:e=>{e.preventDefault();review(e.dataTransfer.files.length===1?e.dataTransfer.files[0]:null);}},
        el("div",{class:"between"},el("h3",{class:"card-title"},t("Drop one file here","Пуснете един файл тук")),
          el("button",{class:"btn btn-ghost",onclick:()=>{bg=!bg; draw();}},bg?"English":"Български")),
        note(t("Remove photo metadata from JPEG, PNG or WebP (20 MB, 32 MP). Redact email addresses and phone numbers in UTF-8 TXT, MD or CSV (1 MB).",
          "Премахнете метаданните от JPEG, PNG или WebP (20 MB, 32 MP). Скрийте имейли и телефони в UTF-8 TXT, MD или CSV (1 MB).")),
        input,el("button",{class:"btn btn-primary",onclick:()=>input.click()},t("Choose file","Избери файл")),
        el("button",{class:"btn btn-ghost",onclick:draw},t("Clear","Изчисти")),
        note(t("Processed on this device. Save under a new name to keep your original.","Локална обработка. Запазете под ново име, за да запазите оригинала.")));
      document.getElementById("page-title").textContent=t("Before You Share","Преди споделяне");
      document.getElementById("page-sub").textContent=t("Offline file review","Офлайн проверка на файлове");
      view.replaceChildren(zone,out);
    }
    draw();
  },{title:"Before You Share"});
})();
