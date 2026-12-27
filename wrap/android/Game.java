package fr.notai.swing;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;

/** One full-screen web view that plays the game files inside the app. */
public class Game extends Activity {
  // An address Google keeps free for files inside an app. Never change it: the best score is saved under it.
  private static final String HOME = "https://appassets.androidplatform.net/";
  private WebView web;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    web = new WebView(this);
    web.setBackgroundColor(Color.BLACK);
    WebSettings settings = web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true); // best score, looks and sliders
    settings.setMediaPlaybackRequiresUserGesture(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        if (!request.getUrl().toString().startsWith(HOME)) return null;
        String name = request.getUrl().getPath().substring(1);
        if (name.isEmpty()) name = "index.html";
        try {
          return new WebResourceResponse(type(name), "utf-8", getAssets().open(name));
        } catch (IOException e) {
          return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
        }
      }
    });
    setContentView(web);
    web.loadUrl(HOME);
  }

  private static String type(String name) {
    if (name.endsWith(".html")) return "text/html";
    if (name.endsWith(".js")) return "text/javascript";
    if (name.endsWith(".json")) return "application/json";
    return "application/octet-stream";
  }

  @Override public void onWindowFocusChanged(boolean focused) {
    super.onWindowFocusChanged(focused);
    if (focused) web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @Override protected void onPause() { // the game sees it is hidden, and pauses
    web.onPause();
    super.onPause();
  }

  @Override protected void onResume() {
    super.onResume();
    web.onResume();
  }

  @Override protected void onDestroy() {
    web.destroy();
    super.onDestroy();
  }
}
