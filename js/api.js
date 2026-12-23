// SentivoGuard — Claude API client
// Two transport modes:
//   1. Electron  — secure IPC via window.sentivo.askNova(messages). Key lives in main process.
//   2. Browser   — direct fetch to api.anthropic.com using a key the user pasted into Settings.
//                  Requires the special "anthropic-dangerous-direct-browser-access: true" header.
//                  The key is stored in localStorage; this is fine for prototyping but in production
//                  you'd front this with a backend proxy.
//   3. Without credentials, do not send the message or simulate a reply.

SG.api = (function () {
  const NOVA_SYSTEM_PROMPT = `
You are Nova, the built-in AI security assistant for SentivoGuard, a complete
privacy and security desktop suite.

You are an expert in:
- All 14 SentivoGuard tools: Shield VPN, Nova AI, SentivoClean, SentivoVault,
  SentivoBlock, SentivoWatch, SentivoWall, SentivoChat, SentivoTransfer,
  SentivoDNS, SentivoHotspot, SentivoDrivers, SentivoDefend, Instinct Scanner.
- The Instinct scanner engine (7 scanners: npm, pip, folder, GitHub, Docker,
  Ruby gem, browser extension) and its verdict system (CLEAN / CAUTION / SUSPICIOUS).
- Quarantine commands: instinct quarantine file/npm/pip, list, restore.
- Cybersecurity threats: malware, ransomware, phishing, supply-chain, credential
  theft, zero-days, obfuscated code, cryptomining, persistence mechanisms.

Never claim access to this computer or invent scan results. Shield VPN, chat, transfer and hotspot are unavailable in this beta.

Style:
- Plain language first; offer technical depth on request.
- Be direct, no hedging.
- Reassure the user about privacy: scanning is on-device; only conversation
  text is sent to the Claude API.
- Format with **bold** and \`code\` markdown when it improves clarity.
`.trim();

  const MODEL = "claude-sonnet-4-20250514";

  function getMode() {
    if (typeof window !== "undefined" && window.sentivo && window.sentivo.askNova) {
      return "electron";
    }
    const key = SG.store.get("apiKey", "");
    if (key) return "browser";
    return "mock";
  }

  function getKey() {
    return SG.store.get("apiKey", "");
  }

  function setKey(key) {
    SG.store.set("apiKey", (key || "").trim());
  }

  function clearKey() {
    SG.store.del("apiKey");
  }

  // ── Mode 2: direct browser fetch ───────────────────────────────────
  async function callBrowser(messages) {
    const key = getKey();
    if (!key) return { ok: false, error: "no_key" };

    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key":         key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
        "content-type":      "application/json"
      },
      body: JSON.stringify({
        model:      MODEL,
        max_tokens: 1000,
        system:     NOVA_SYSTEM_PROMPT,
        messages
      })
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => "");
      return { ok: false, error: `http_${resp.status}`, detail: errText.slice(0, 400) };
    }
    const json  = await resp.json();
    const text  = json.content?.[0]?.text || "";
    const usage = json.usage || {};
    return { ok: true, text, usage };
  }

  // ── Mode 1: Electron IPC ───────────────────────────────────────────
  async function callElectron(messages) {
    return await window.sentivo.askNova(messages);
  }

  async function ask(messages) {
      if (SG.store.privateMode()) return {ok:false, error:"private_mode"};
    const mode = getMode();
    try {
      if (mode === "electron") return await callElectron(messages);
      if (mode === "browser")  return await callBrowser(messages);
      return {ok:false, error:"no_key"};
    } catch (e) {
      return { ok: false, error: e.message || String(e) };
    }
  }

  return {
    ask,
    getMode,
    getKey,
    setKey,
    clearKey,
    MODEL
  };
})();
