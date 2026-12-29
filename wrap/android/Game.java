package fr.notai.infall;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** One full-screen web view that plays the game files inside the app. */
public class Game extends Activity {
  // An address Google keeps free for files inside an app. Never change it: the best score is saved under it.
  private static final String HOME = "https://appassets.androidplatform.net/";
  // The leaderboard, which the player turns on. The game can reach no other address. The same as in game/online.js.
  private static final String BOARD = "https://infall.notai-fr.workers.dev/";
  private static Updates updates; // one for the app, however often this window is made
  private WebView web;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    if (updates == null) updates = new Updates(this);
    web = new WebView(this);
    web.setBackgroundColor(Color.BLACK);
    WebSettings settings = web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true); // best score, looks and sliders
    settings.setMediaPlaybackRequiresUserGesture(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        String address = request.getUrl().toString();
        if (address.startsWith(BOARD) || !address.startsWith("http")) return null; // the web view gets it, as the font inside a file
        if (!address.startsWith(HOME)) return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", null, null);
        String name = request.getUrl().getPath().substring(1);
        if (name.isEmpty()) name = "index.html";
        if (name.equals("update")) return said(updates.facts());
        if (request.getMethod().equals("POST")) {
          if (name.equals("app/update")) updates.download();
          if (name.equals("app/apply")) updates.install(Game.this);
          if (name.equals("app/clean")) updates.removeOld(Game.this);
          return said("");
        }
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

  private static WebResourceResponse said(String text) {
    return new WebResourceResponse("application/json", "utf-8", new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8)));
  }

  private static String type(String name) {
    if (name.endsWith(".html")) return "text/html";
    if (name.endsWith(".js")) return "text/javascript";
    if (name.endsWith(".json")) return "application/json";
    return "application/octet-stream";
  }

  @Override public void onWindowFocusChanged(boolean focused) {
    super.onWindowFocusChanged(focused);
    web.evaluateJavascript("window.dispatchEvent(new Event('" + (focused ? "focus" : "blur") + "'))", null); // the notification shade, say: the game pauses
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
