SG.router.register("vpn", view => {
  view.append(SG.el("section", { class: "card" },
    SG.el("h3", {}, "Shield VPN is unavailable"),
    SG.el("p", {}, "This build does not create a VPN tunnel or change your network settings.")));
}, { title: "Shield VPN", sub: "Unavailable in this beta" });
