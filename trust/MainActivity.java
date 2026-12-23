package com.sentivoguard.trust.beta;
import android.app.Activity;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.content.Intent;
import android.net.Uri;
import java.io.*;

public final class MainActivity extends Activity {
  private WebView web;
  private ValueCallback<Uri[]> pending;
  private static final String HOME="https://offline.invalid/index.html";
  @Override public void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    web=new WebView(this);
    web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener(){public WindowInsets onApplyWindowInsets(View v, WindowInsets i){
      v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),
        i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
      return i.consumeSystemWindowInsets();}
    });
    web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
    WebSettings s=web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(true);
    s.setCacheMode(WebSettings.LOAD_NO_CACHE);
    s.setBlockNetworkLoads(true);
    CookieManager.getInstance().setAcceptCookie(false);
    web.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
      @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
        if(HOME.equals(r.getUrl().toString())) try{
          return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));
        }catch(IOException ignored){}
        return new WebResourceResponse("text/plain","UTF-8",null);
      }
    });
    web.setWebChromeClient(new WebChromeClient(){
      @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams p){
        if(pending!=null)pending.onReceiveValue(null);
        pending=cb;
        Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
          .setType(p.getAcceptTypes().length>0 && p.getAcceptTypes()[0].startsWith("image/")?"image/*":"*/*")
          .putExtra(Intent.EXTRA_LOCAL_ONLY,true);
        try{startActivityForResult(pick,91);}catch(Exception e){pending=null;cb.onReceiveValue(null);}
        return true;
      }
    });
    setContentView(web);
    web.loadUrl(HOME);
  }
  @Override protected void onActivityResult(int request,int result,Intent data){
    super.onActivityResult(request,result,data);
    if(request!=91||pending==null)return;
    Uri chosen=(result==RESULT_OK && data!=null)?data.getData():null;
    pending.onReceiveValue(chosen!=null && "content".equals(chosen.getScheme())?new Uri[]{chosen}:null);
    pending=null;
  }
  @Override protected void onDestroy(){
    if(pending!=null)pending.onReceiveValue(null);
    web.destroy();
    super.onDestroy();
  }
}
