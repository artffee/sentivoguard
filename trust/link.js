// Local text analysis only. Never fetch, store, log or render the input as a link.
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
