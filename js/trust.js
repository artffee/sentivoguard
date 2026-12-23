SG.router.register("trust", view => {
  view.append(SG.el("iframe", {
    src:"/assets/trust.html", title:"Before You Trust", sandbox:"allow-scripts",
    referrerpolicy:"no-referrer",
    style:"width:100%;height:calc(100vh - 146px);min-height:440px;border:0;border-radius:16px;background:#f6f7f1"
  }));
}, {title:"Before You Trust",sub:"Offline checks · English / Български"});
