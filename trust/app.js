"use strict";
let bg=navigator.language.startsWith("bg"), mode=-1, seq=0, pdf;
const $=id=>document.getElementById(id), t=(en,bul)=>bg?bul:en;
function el(tag,props,...kids){
 const node=document.createElement(tag);
 Object.assign(node,props);
 node.append(...kids);
 return node;
}
const p=s=>el("p",{},s);
const button=(text,onclick,className="")=>el("button",{onclick,className},text);
const paths=[
 "M3 4H21V17H10L4 21V17H3ZM7 9H17M7 12H13",
 "M10 14L14 10M8 11L5 14A4 4 0 0 0 11 20L14 17M16 13L19 10A4 4 0 0 0 13 4L10 7",
 "M3 3H9V9H3ZM15 3H21V9H15ZM3 15H9V21H3ZM14 14H17V17H21V21M14 20V21M21 13V14",
 "M5 2H14L20 8V22H5ZM14 2V8H20M9 13H16M9 17H14",
 "M3 4L8 3L10 9L7 11Q9 15 13 17L15 14L21 16L20 21Q4 21 3 4Z"
];
function menu(){return [
 [t("Message","Съобщение"),t("SMS, email or chat","SMS, имейл или чат")],
 [t("Website","Уебсайт"),t("Links and online shops","Връзки и онлайн магазини")],
 [t("QR code","QR код"),t("Photo or screenshot","Снимка или екранна снимка")],
 [t("Document","Документ"),t("PDF, DOCX, TXT, MD, CSV","PDF, DOCX, TXT, MD, CSV")],
 [t("Phone number","Телефонен номер"),t("Country code and format","Код на държава и формат")]
]}
function draw(next){
 seq++; mode=next;
 const v=$("view"); v.replaceChildren(); window.scrollTo(0,0);
 document.documentElement.lang=bg?"bg":"en";
 $("lang").textContent=bg?"EN":"БГ";
 $("lang").ariaLabel=bg?"English":"Български";
 $("foot").textContent=t("Offline checks · No saved history","Офлайн проверка · Без запазена история");
 $("help").textContent=t("Already sent money or a code?","Вече изпрати пари или код?");
 $("help").hidden=mode===5;
 $("help").style.display=mode===5?"none":"flex";
 if(mode<0){
   const list=el("div",{className:"list"});
   menu().forEach(([name,desc],i)=>{
     const icon=el("i",{});
     icon.innerHTML='<svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>';
     const b=button(icon,()=>draw(i));
     b.append(el("span",{},name,el("small",{},desc)),el("span",{className:"chev"},"›"));
     list.append(b);
   });
   v.append(el("h1",{},t("Before you trust","Преди да се довериш")),p(t("What would you like to check?","Какво искаш да провериш?")),list);
   return;
 }
 v.append(button(t("‹  All checks","‹  Всички проверки"),()=>draw(-1),"flat"));
 if(mode===5){
   v.append(el("h1",{},t("Act now","Действай веднага")),el("ol",{},...[
    t("End the call or chat. Do not send more money or codes.","Прекрати разговора. Не изпращай повече пари или кодове."),
    t("Contact your bank or payment provider immediately using its official app or the number on your card. Report the fraud and ask to stop or reverse the payment.","Свържи се веднага с банката или платежната услуга чрез официалното приложение или номера на картата. Съобщи за измамата и поискай спиране или връщане на плащането."),
    t("If you shared login details, use a trusted device to change the password wherever you used it. Sign out other sessions and enable two-step verification.","Ако си споделил данни за вход, от надеждно устройство смени паролата навсякъде, където я използваш. Прекрати другите сесии и включи двустепенна проверка."),
    t("Keep receipts and messages. Report the incident to the platform and local police.","Запази разписките и съобщенията. Сигнализирай платформата и полицията.")
   ].map(s=>el("li",{},s))),p(t("Guidance only. This app makes no calls or reports.","Само насоки. Приложението не се обажда и не подава сигнали.")));
   return;
 }
 const file=mode===2||mode===3;
 v.append(el("h1",{},menu()[mode][0]),p([
 t("Paste the message. Remove real passwords and personal codes first.","Постави съобщението. Първо премахни истинските пароли и лични кодове."),
 t("Paste an address. Only its spelling and structure are checked. The site stays closed.","Постави адрес. Проверяват се само изписването и структурата. Сайтът не се отваря."),
 t("Choose a clear image with one QR code, up to 10 MB. No link will open.","Избери ясна снимка с един QR код до 10 MB. Връзката няма да се отвори."),
 t("Checks extracted text for scam patterns and contact details. Up to 8 MB, first 10 PDF pages. No OCR, antivirus or metadata removal.","Проверка на извлечения текст за признаци на измама и контакти. До 8 MB и първите 10 PDF страници. Без разпознаване на изображения, антивирус или премахване на метаданни."),
 t("Enter + and the country code, or a local number for the selected country. Caller ID can be faked.","Въведи + и международния код или местен номер за избраната държава. Номерът на екрана може да е подправен.")
 ][mode]));
 if(mode===4){
   const select=el("select",{id:"country",ariaLabel:t("Country","Държава")});
   for(const [code,label] of [["BG","България +359"],["US","USA +1"],["GB","UK +44"],["DE","Deutschland +49"],["IT","Italia +39"]])select.add(new Option(label,code));
   v.append(select);
 }
 const f=el(mode===0?"textarea":"input",{id:"data",autocomplete:"off",spellcheck:false,ariaLabel:menu()[mode][0]});
 if(file){f.type="file";f.accept=mode===2?"image/*":".pdf,.docx,.txt,.csv,.md"}
 else{f.maxLength=mode===0?16000:mode===4?40:4096;f.placeholder=[t("Paste text here","Постави текст тук"),"https://example.org","","","+359 …"][mode];if(mode===4)f.type="tel"}
 const result=el("div",{id:"result",role:"status",tabIndex:-1});
 const run=button(t("Check","Провери"),check,"go");
 const invalidate=()=>{seq++;result.replaceChildren();run.disabled=false};
 f.oninput=invalidate;if(mode===4)$("country").onchange=invalidate;
 v.append(f,el("div",{className:"row"},run,button(t("Clear","Изчисти"),()=>draw(mode))),result);
 if([0,1,4].includes(mode))v.append(button(t("Try an example","Опитай пример"),()=>{
   invalidate();
   f.value=mode===0?t("Your parcel is waiting. Pay a delivery fee immediately at https://parcel.example/fee","Пратката ти чака. Плати такса за доставка веднага на https://parcel.example/fee"):mode===1?"http://shop.example@192.0.2.3/offer":"+1 202 555 0142";
   check();
 },"flat"));
 async function check(){
   const job=++seq;run.disabled=true;
   result.textContent=t("Checking locally…","Локална проверка…");
   try{
    const value=file?f.files[0]:f.value.trim();
    if(!value)throw Error();
    const r=await analyze(mode,value);
    if(job!==seq)return;
    const box=el("div",{className:r.flags.length?"result warn":"result"});
    box.append(el("h2",{},r.flags.length?t("Pause and verify","Спри и провери"):r.title||t("No obvious signals found","Няма явни сигнали")));
    if(r.detail)box.append(p(r.detail));
    if(r.flags.length)box.append(el("ul",{},...r.flags.map(s=>el("li",{},s))));
    box.append(p(r.advice||t("A check cannot prove safety. Confirm with the sender through a channel you already trust.","Проверката не доказва безопасност. Потвърди чрез вече познат канал за връзка.")));
    result.replaceChildren(box);
   }catch{
    if(job!==seq)return;
    result.replaceChildren(el("div",{className:"result warn"},[
     t("Enter a message.","Въведи съобщение."),t("Enter a valid HTTP or HTTPS address.","Въведи валиден HTTP или HTTPS адрес."),
     t("QR unreadable. Crop to one code with a white border and try again.","Нечетлив QR код. Изрежи около един код с бяла рамка и опитай пак."),
     t("No readable text. Try an unlocked, text-based file or paste an excerpt under Message.","Няма четим текст. Опитай отключен текстов файл или постави откъс в Съобщение."),
     t("Check the number and country code. Use digits and standard phone punctuation.","Провери номера и кода на държавата. Използвай цифри и стандартни разделители.")
    ][mode]));
   }finally{if(job===seq){run.disabled=false;result.focus({preventScroll:true});result.scrollIntoView({block:"nearest"})}}
 }
}
$("help").onclick=()=>draw(5);
$("lang").onclick=()=>{bg=!bg;draw(mode)};
function site(raw){
 const a=inspect(raw);
 if(!a)throw Error();
 const flags=a.flags.map(k=>hints[k][+bg]);
 if(/(?:^|[.-])(?:outlet|clearance|discount|sale|80off|90off|promocii|razprodazhba)(?:[.-]|$)/i.test(a.host))
 flags.push(t("This domain advertises a discount. Confirm the seller independently before buying.","Домейнът рекламира отстъпка. Провери търговеца независимо преди покупка."));
 return {detail:t("Destination host · ","Хост · ")+a.host,flags,advice:t("No live reputation check. Compare the entire host with the official address. For shops, check the seller and return terms before paying.","Без онлайн проверка на репутацията. Сравни целия хост с официалния адрес. За магазин провери търговеца и условията за връщане.")};
}
function message(text){
 const s=text.normalize("NFKC").replace(/[\u200b-\u200f\ufeff]/g,"").toLowerCase();
 const flags=[],hosts=new Set();
 const add=(cond,en,bul)=>{if(cond)flags.push(t(en,bul))};
 const sensitive=/\b(?:otp|pin|cvv|password|passcode|verification code|security code|one.time code)\b|парол|пин код|код за (?:достъп|потвърждение|сигурност)|еднократен код|смс код|sms код/.test(s);
 const payment=/pay(?:ment)?|fee\b|card\b|transfer|плат[ие]|плащ|такс[аи]|карт[аоу]|прев[ое]д|сума/.test(s);
 const delivery=/delivery|parcel|courier|shipment|fedex|dhl|еконт|спиди|speedy|econt|пратк|куриер|доставк|пощи/.test(s);
 const bank=/bank|account|банк|сметк|дск|обб|пощенска|unicredit|уникредит/.test(s);
 const market=/olx|marketplace|bazar\.bg|купувач|buyer|продавач/.test(s);
 const links=s.match(/(?:https?:\/\/|www\.)[^\s<>"']+|(?:[a-z0-9-]{1,63}\.){1,12}(?:bg|com|net|org|io|xyz|top|shop|click|ly|me|eu)(?:\/[^\s<>]*)?/gi)||[];
 add(sensitive,"A password, card security code or login code is mentioned. Keep it private.","Спомената е парола или код за карта или вход. Запази го в тайна.");
 add(/urgent|immediately|within \d+|final notice|suspended|last chance|спешно|веднага|последен шанс|блокиран|до \d+ (?:минути|часа)/.test(s),"Time pressure can discourage verification.","Натискът за бързане може да попречи на проверката.");
 add(delivery&&(payment||links.length),"Delivery request with a fee or link. Check tracking in the courier’s own app.","Доставка с такса или връзка. Провери пратката в приложението на куриера.");
 add(bank&&(sensitive||payment||links.length||/blocked|suspend|блокир/.test(s)),"Bank or account request. Call the number on your card.","Искане за банка или сметка. Обади се на номера от картата си.");
 add(market&&(payment||links.length),"Marketplace payment request. Stay inside the original platform.","Искане за плащане през обява. Остани в оригиналната платформа.");
 add(/guaranteed (profit|return)|double your money|risk.free investment|гарантиран[аи]? (печалб|доходност|възвръщаемост)|безрисков|удвои парите/.test(s),"A guaranteed investment return is a warning sign.","Обещаната гарантирана печалба е предупредителен знак.");
 add(/gift cards?|crypto wallet|safe account|wire (?:money|transfer)|защитена сметка|сигурна сметка|подаръчн[аи] карт|крипто портфейл|anydesk|teamviewer|remote access|отдалечен достъп/.test(s),"Unusual payment or remote-access language. Stop and verify independently.","Необичайно плащане или отдалечен достъп. Спри и провери независимо.");
 add(/(?:hi mum|hi mom|hi dad|мамо|татко)/.test(s)&&/new number|нов номер|money|пари/.test(s),"Possible family impersonation. Call the person’s old number.","Възможно представяне за близък. Обади се на познатия номер.");
 for(const raw of links.slice(0,8)){
   try{const a=site(raw.replace(/[.,!?;)]+$/,""));hosts.add(a.detail);flags.push(...a.flags)}
   catch{flags.push(t("Unreadable link. Do not follow it.","Неразпозната връзка. Не я следвай."))}
 }
 if(links.length>8)flags.push(t("Only eight links checked.","Проверени са само осем връзки."));
 return {flags:[...new Set(flags)],detail:[...hosts].join("\n")};
}
async function scanQR(file){
 if(file.size>10485760)throw Error();
 const image=await createImageBitmap(file);
 try{
 const c=document.createElement("canvas"),scale=Math.min(1,1600/Math.max(image.width,image.height));
 c.width=Math.round(image.width*scale);c.height=Math.round(image.height*scale);
 const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);
 const code=jsQR(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height);
 if(!code?.data)throw Error();
 const raw=code.data.trim();
 if(inspect(raw))return site(raw);
 if(/^[a-z][\w+.-]*:|^\/\//i.test(raw))return {flags:[t("Special action, credentials or unsupported link. Nothing was opened.","Специално действие, данни за вход или неподдържана връзка. Нищо не е отворено.")],detail:t("Payload hidden for privacy.","Съдържанието е скрито за поверителност.")};
 const r=message(raw);r.detail=t("Text QR · ","Текст · ")+raw.slice(0,180)+"\n"+r.detail;return r;
 }finally{image.close()}
}
async function loadModule(data){
 const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:"text/javascript"}));
 try{return await import(url)}finally{URL.revokeObjectURL(url)}
}
async function documentText(file){
 if(file.size>8388608)throw Error();
 const bytes=new Uint8Array(await file.arrayBuffer());let text="",scope="";
 if(/\.pdf$/i.test(file.name)){
   if(!pdf){globalThis.pdfjsWorker=await loadModule("__WORKER__");pdf=await loadModule("__PDF__")}
   const task=pdf.getDocument({data:bytes,isEvalSupported:false,useWorkerFetch:false,disableFontFace:true,useSystemFonts:false});
   try{
    const doc=await task.promise;
    const count=Math.min(doc.numPages,10);
    scope=t("PDF pages checked","Проверени PDF страници")+" · "+count+"/"+doc.numPages;
    for(let i=1;i<=count&&text.length<50000;i++){
      const page=await doc.getPage(i);
      text+=(await page.getTextContent()).items.map(x=>x.str).join(" ")+"\n";
    }
   }finally{await task.destroy()}
 }else if(/\.docx$/i.test(file.name)){
   const part=fflate.unzipSync(bytes,{filter:e=>e.name==="word/document.xml"&&e.originalSize<=4000000})["word/document.xml"];
   if(!part||part.length>4000000)throw Error();
   const xml=new TextDecoder("utf8",{fatal:true}).decode(part);
   if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error();
   const doc=new DOMParser().parseFromString(xml,"application/xml");
   if(doc.querySelector("parsererror"))throw Error();
   text=Array.from(doc.getElementsByTagNameNS("*","p"),q=>q.textContent).join("\n");
   scope=t("DOCX body only","Само основният текст на DOCX");
 }else if(/\.(txt|csv|md)$/i.test(file.name))text=new TextDecoder("utf8",{fatal:true}).decode(bytes);
 if(!text.trim()||text.includes("\0"))throw Error();
 if(text.length>50000)scope+=t(" · First 50,000 characters only"," · Само първите 50 000 знака");
 text=text.slice(0,50000);
 const r=message(text);
 const emails=(text.match(/[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{1,32}/g)||[]).length;
 const phones=(text.match(/\+?\d(?:[ ().-]{0,3}\d){7,14}/g)||[]).length;
 r.detail=[scope,t("Possible emails","Възможни имейли")+" · "+emails,t("Phone-like numbers","Числа като телефони")+" · "+phones,r.detail].filter(Boolean).join("\n");
 if(emails||phones)r.flags.push(t("Review possible personal details before forwarding.","Прегледай възможните лични данни преди препращане."));
 return r;
}
async function analyze(i,x){
 if(i===0)return message(x);
 if(i===1)return site(x);
 if(i===2)return scanQR(x);
 if(i===3)return documentText(x);
 if(!/^\+?[\d ().-]+$/.test(x))throw Error();
 const n=libphonenumber.parsePhoneNumberFromString(x.replace(/^00/,"+"),{defaultCountry:$("country").value,extract:false});
 if(!n)throw Error();
 const country=n.country?new Intl.DisplayNames([bg?"bg":"en"],{type:"region"}).of(n.country):"";
 return {title:t("Recognized format","Разпознат формат"),detail:country+"  +"+n.countryCallingCode+" · "+n.formatInternational(),
 flags:n.isValid()?[]:[t("Number does not match the expected format.","Номерът не отговаря на очаквания формат.")],
 advice:t("This cannot identify the caller or check abuse reports. Hang up and call a number you already know.","Не може да се установи кой звъни или дали има сигнали. Затвори и се обади на познат номер.")};
}
draw(-1);
