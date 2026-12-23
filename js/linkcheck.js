// Local text analysis only. Never fetch, store, log or render the input as a link.
(function () {
  const hints = {
    http: ["This address uses HTTP without encryption.", "Адресът използва HTTP без шифроване."],
    user: ["Text before @ can disguise the destination. Check the host below.", "Текстът преди @ може да скрие получателя. Провери хоста по-долу."],
    idn: ["Internationalized domain. Check its encoded spelling carefully.", "Международно име на домейн. Провери внимателно изписването му."],
    ip: ["The host is a numeric IP address.", "Хостът е цифров IP адрес."],
    short: ["A short link can hide the final destination.", "Краткият адрес може да скрива крайната дестинация."],
    port: ["This link uses a nonstandard port.", "Адресът използва нестандартен порт."],
    file: ["The path looks like a software download. Confirm the publisher first.", "Адресът прилича на връзка за изтегляне на софтуер. Провери издателя."],
    nested: ["This address contains another URL. The destination may change.", "Адресът съдържа втори URL. Възможно е пренасочване."]
  };
  function inspect(raw) {
    const input = raw.trim();
    if (!input || input.length > 4096 || /[\s\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(input)) return null;
    const explicit = /^https?:\/\/[^/]/i.test(input);
    if (!explicit && (/^[a-z][\w+.-]*:/i.test(input) || /^[/?#]/.test(input) || input.includes("@"))) return null;
    let url;
    try { url = new URL(explicit ? input : "https://" + input); } catch { return null; }
    const host = url.hostname.replace(/\.$/, "");
    const ipv6 = host.startsWith("[");
    if (!ipv6 && (!host.includes(".") || host.length>253 ||
        host.split(".").some(part => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part)))) return null;
    const flags = [];
    if (url.protocol === "http:") flags.push("http");
    if (url.username || url.password) flags.push("user");
    if (/(^|\.)xn--/.test(host)) flags.push("idn");
    if (ipv6 || /^\d+\.\d+\.\d+\.\d+$/.test(host)) flags.push("ip");
    if (/(^|\.)(bit\.ly|t\.co|tinyurl\.com|is\.gd|ow\.ly|buff\.ly|rb\.gy)$/.test(host)) flags.push("short");
    if (url.port) flags.push("port");
    let path;
    try { path = decodeURIComponent(url.pathname); } catch { return null; }
    if (/\.(exe|msi|scr|cmd|bat|apk|dmg|ps1|vbs|js|com|jar|lnk)\/?$/i.test(path)) flags.push("file");
    if ([...url.searchParams.values()].some(v => /^(?:https?:)?\/\//i.test(v))) flags.push("nested");
    return {host, flags};
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = inspect; return; }
  SG.router.register("linkcheck", view => {
    const el = SG.el;
    let lang = SG.store.get("linkLanguage", "en") === "bg" ? 1 : 0;
    const text = (en,bg) => lang ? bg : en;
    function draw(previous = "") {
      const field = el("input", {id:"local-link", type:"text", autocomplete:"off", spellcheck:"false",
        autocapitalize:"off", placeholder:"https://example.com",
        style:"width:100%;margin:12px 0 18px;font:16px monospace;padding:14px;border:1px solid var(--bg-4);border-radius:8px;color:inherit;background:var(--bg-0)"});
      field.value = previous;
      const result = el("div", {role:"status", "aria-live":"polite", style:"margin-top:24px;overflow-wrap:anywhere;line-height:1.75"});
      const check = () => {
        result.replaceChildren();
        const report = inspect(field.value);
        if (!report) {
          result.textContent = text("Enter a web address such as https://example.com.", "Въведи уеб адрес, например https://example.com.");
          return;
        }
        result.append(el("div",{class:"muted"}, text("Destination host", "Хост на връзката")),
          el("strong",{style:"font:600 22px monospace;user-select:all;direction:ltr"},report.host),
          el("h3",{style:"margin-top:18px"},report.flags.length ?
            text("Review before opening", "Провери, преди да отвориш") :
            text("No obvious warning signs in the address", "Няма явни предупредителни знаци в адреса")));
        if (report.flags.length) result.append(el("ul",{style:"padding-left:22px"},
          ...report.flags.map(flag => el("li",{},hints[flag][lang]))));
        result.append(el("p",{class:"muted"},text(
          "This does not prove a site is safe. For unexpected payment or sign-in requests, open the official app yourself.",
          "Тази проверка не гарантира безопасност. При неочаквано искане за плащане или вход отвори официалното приложение самостоятелно.")));
      };
      field.oninput = () => result.replaceChildren();
      const form = el("form",{class:"card",lang:lang?"bg":"en",style:"max-width:780px;padding:30px;margin:12px auto",
        onsubmit:e=>{e.preventDefault();check();}},
        el("div",{class:"between"},el("h2",{},text("Check a link","Провери връзка")),
          el("button",{type:"button",class:"btn btn-ghost",onclick:()=>{
            lang = 1-lang; SG.store.set("linkLanguage",lang?"bg":"en"); draw(field.value);
          }},text("Български","English"))),
        el("p",{class:"muted",style:"margin:16px 0 28px"},text(
          "Paste a link from an email, message or QR code. This check reads only the text. It never opens the site or saves the link.",
          "Постави връзка от имейл, съобщение или QR код. Проверява се само текстът. Сайтът не се отваря и връзката не се запазва.")),
        el("label",{for:"local-link"}, text("Web address","Уеб адрес")),field,
        el("div",{class:"row",style:"gap:12px"},
          el("button",{type:"submit",class:"btn btn-primary"},text("Check address","Провери адреса")),
          el("button",{type:"button",class:"btn btn-ghost",onclick:()=>{field.value="";result.replaceChildren();field.focus();}},text("Clear","Изчисти"))),
        result);
      view.replaceChildren(form);
      field.focus();
      if(previous) check();
    }
    draw();
  }, {title:"Link Check",sub:"Offline · EN / BG"});
})();
