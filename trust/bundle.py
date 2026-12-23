from pathlib import Path as P
import html,base64,re
lib=P("build/node_modules")
read=lambda p:(lib/p).read_text()
def mod(f):return base64.b64encode((lib/("pdfjs-dist/legacy/build/"+f+".min.mjs")).read_bytes()).decode()
licenses="\n".join(f+"\n"+read(f) for f in ["jsqr/LICENSE","fflate/LICENSE","libphonenumber-js/LICENSE","libphonenumber-js/LICENSE.Apache","pdfjs-dist/LICENSE"])
libs=";\n".join([P("build/qr.min.js").read_text(),read("fflate/umd/index.js"),read("libphonenumber-js/bundle/libphonenumber-max.js")])
libs=re.sub(r'//# sourceMappingURL=.*','',libs)
app=P("link.js").read_text()+P("app.js").read_text().replace("__WORKER__",mod("pdf.worker")).replace("__PDF__",mod("pdf"))
page=P('page.html').read_text().replace("__LICENSE__",html.escape(licenses)).replace("__LIBS__",libs.replace('</script','<\\/script')).replace("__APP__",app)
P('build/assets/index.html').write_text(page)
if P("../assets").is_dir():
    P("../assets/trust.html").write_text(page)
