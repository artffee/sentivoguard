// Controls apply to this desktop profile. Existing records stay intact until confirmed.
(function () {
  const el = SG.el;
  function label() {
    document.getElementById("privacy-label").textContent =
      SG.store.privateMode() ? "Privacy Center · On" : "Privacy Center";
  }
  label();
  SG.router.register("privacy", function (view) {
    let bg = SG.store.get("linkLanguage", "en") === "bg";
    const t = (en, bul) => bg ? bul : en;
    function refresh(saved, message) {
      SG.activity = SG.store.get("activity", []);
      SG.nova.refreshPrivacy();
      label();
      draw(saved ? message : t("Storage failed. Changes may be lost after restart.", "Грешка при запис. Промените може да се загубят след рестарт."));
    }
    function draw(message = "") {
      const active = SG.store.privateMode();
      const p = (en, bul) => el("p", {class:"card-sub", style:"line-height:1.55;margin:10px 0"}, t(en, bul));
      const card = (...children) => el("section", {class:"card", style:"margin-bottom:16px"}, ...children);
      const h = (en, bul) => el("h3", {class:"card-title"}, t(en, bul));
      document.getElementById("page-title").textContent = t("Privacy Center", "Поверителност");
      document.getElementById("page-sub").textContent = t("This desktop profile", "Този профил на компютъра");
      view.replaceChildren(
        card(el("div",{class:"between"},
          h("Private mode", "Поверителен режим"),
          el("button",{class:"btn btn-ghost", id:"privacy-lang",onclick:()=>{
            bg = !bg;
            SG.store.set("linkLanguage", bg ? "bg" : "en");
            draw();
          }},bg ? "English" : "Български")),
          p("Hide past activity, the latest disk scan summary and Nova chats. Pause saving all three. Desktop file alerts hide names and paths.",
            "Скрива активността, последното обобщение от сканиране на диска и чатовете с Nova. Спира записа им. Известията за файлове скриват имената и пътищата."),
          p("Switching modes closes Nova and clears its draft. Turning private mode off restores earlier records.",
            "Смяната на режима затваря Nova и изчиства черновата. При изключване старите записи отново се виждат."),
          el("button",{class:"btn btn-primary",id:"private-mode",role:"switch","aria-label":t("Private mode","Поверителен режим"),"aria-checked":String(active),onclick:()=>{
            SG.store.set("privateMode", !active);
            refresh(SG.store.flush(),active ? t("Private mode off","Режимът е изключен") : t("Private mode on","Режимът е включен"));
            document.getElementById("private-mode").focus();
          }},active ? t("On · Turn off","Включен · Изключи") : t("Off · Turn on","Изключен · Включи")),
          el("div",{role:"status",style:"margin-top:8px"},message)),
        card(h("What leaves this device", "Какво се изпраща"),
          p("Private mode blocks new Nova conversations with Anthropic and VirusTotal file hash lookups from the app. It cannot recall requests already sent.",
            "Режимът блокира новите заявки от приложението към Anthropic през Nova и проверките на файлови хешове във VirusTotal. Вече изпратени заявки не могат да се оттеглят."),
          p("Link Check runs locally in both modes. Other tools can still use the network. This setting does not hide your IP address.",
            "Проверката на връзки е локална и в двата режима. Други инструменти могат да използват мрежата. IP адресът ви остава видим.")),
        card(h("Clear local history", "Изчистване на историята"),
          p("Remove the three saved histories, including hidden records. Files, quarantine, Vault, settings, keys and usage totals stay intact. This does not erase provider records or system logs.",
            "Премахва трите вида история, включително скритите записи. Запазва файловете, карантината, сейфа, настройките, ключовете и общите броячи. Не трие системни дневници или данни при доставчици."),
          el("button",{id:"clear-history",class:"btn btn-ghost",onclick:()=>{
            if (!confirm(t("Delete activity, the latest scan summary and Nova chats on this device? This cannot be undone.",
              "Да се изтрият ли активността, последното обобщение и чатовете с Nova на това устройство? Действието е необратимо."))) return;
            refresh(SG.store.clearHistory(),t("Local history cleared.","Локалната история е изчистена."));
            document.getElementById("clear-history").focus();
          }}, t("Clear local history…","Изчисти историята…"))));
    }
    draw();
  }, {title:"Privacy Center"});
})();
