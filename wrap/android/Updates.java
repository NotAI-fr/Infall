package fr.notai.infall;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.SystemClock;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Looks for a newer release, downloads it and hands it to Android, which asks before it installs.
 * The game asks for the state and shows the button. The PC program gives the same answers.
 */
final class Updates {
  private static final String LATEST = "https://api.github.com/repositories/1511664183/releases/latest"; // its number, which stays when it is renamed
  private static final String FILES = "https://github.com/";
  // Who signs the official app. One signed by anybody else could not be updated with it, so it does not look.
  private static final String MAKER = "534a22cd725eebbf5c39114c05c22e80784db5b87ba830eaa29cc5707ab5fd11";
  private static final String OLD = "fr.notai.swing"; // the id of this app up to 0.62.0
  private static final long HOUR = 3600_000;

  private final Context app;
  private final File file;
  private String state = ""; // "", checking, none, ready, loading, loaded, failed
  private double part; // of the download, 0 to 1
  private long checked = -HOUR;
  private String address, digest;
  private long size;

  Updates(Context context) {
    app = context.getApplicationContext();
    file = new File(app.getCacheDir(), "update.apk");
  }

  synchronized String facts() {
    if ((state.isEmpty() || state.equals("none")) && SystemClock.elapsedRealtime() - checked >= HOUR) {
      state = "checking";
      checked = SystemClock.elapsedRealtime();
      new Thread(this::check).start();
    }
    return "{\"key\":\"app\",\"state\":\"" + state + "\",\"part\":" + part + ",\"old\":" + oldIsHere() + "}";
  }

  private boolean oldIsHere() {
    try {
      app.getPackageManager().getPackageInfo(OLD, 0);
      return true;
    } catch (PackageManager.NameNotFoundException e) {
      return false;
    }
  }

  /** Opens Android's own question whether to remove the app with the old id. */
  void removeOld(Activity from) {
    from.runOnUiThread(() -> from.startActivity(new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + OLD))));
  }

  private void check() {
    boolean found = false, reached = true;
    try {
      found = find();
      if (!found) file.delete(); // it did its work
    } catch (Exception e) {
      reached = false; // offline: look again when the game asks again
    }
    synchronized (this) {
      state = found ? "ready" : "none";
      if (!reached) checked = -HOUR;
    }
  }

  private boolean find() throws Exception {
    PackageManager packages = app.getPackageManager();
    Signature[] signed = packages.getPackageInfo(app.getPackageName(), PackageManager.GET_SIGNATURES).signatures;
    if (signed.length != 1 || !hex(MessageDigest.getInstance("SHA-256").digest(signed[0].toByteArray())).equals(MAKER)) return false;
    ByteArrayOutputStream text = new ByteArrayOutputStream();
    load(LATEST, text, 1 << 20, false);
    JSONObject release = new JSONObject(text.toString("UTF-8"));
    String version = release.getString("tag_name").replaceFirst("^v", "");
    if (!newer(version, packages.getPackageInfo(app.getPackageName(), 0).versionName)) return false;
    String name = "Infall-" + version + ".apk";
    JSONArray assets = release.getJSONArray("assets");
    for (int i = 0; i < assets.length(); i++) {
      JSONObject asset = assets.getJSONObject(i);
      if (!asset.getString("name").equals(name) || !asset.optString("digest").startsWith("sha256:") || !asset.getString("browser_download_url").startsWith(FILES)) continue;
      synchronized (this) {
        address = asset.getString("browser_download_url");
        digest = asset.getString("digest").substring(7);
        size = asset.getLong("size");
      }
      return true;
    }
    return false;
  }

  static boolean newer(String a, String b) {
    String three = "\\d{1,6}\\.\\d{1,6}\\.\\d{1,6}";
    if (!a.matches(three) || !b.matches(three)) return false;
    String[] x = a.split("\\."), y = b.split("\\.");
    for (int i = 0; i < 3; i++) {
      int more = Integer.parseInt(x[i]) - Integer.parseInt(y[i]);
      if (more != 0) return more > 0;
    }
    return false;
  }

  /** The Update button. */
  synchronized void download() {
    if (!state.equals("ready") && !state.equals("failed")) return;
    state = "loading";
    part = 0;
    new Thread(() -> {
      String end = "failed";
      try {
        if (!whole()) { // it may be here already, when the install was called off
          try (OutputStream out = new FileOutputStream(file)) {
            load(address, out, size, true);
          }
        }
        if (whole()) end = "loaded";
      } catch (Exception e) {
        // the button says it did not work
      }
      synchronized (this) {
        state = end;
      }
    }).start();
  }

  private boolean whole() throws Exception {
    if (file.length() != size) return false;
    MessageDigest sum = MessageDigest.getInstance("SHA-256");
    byte[] some = new byte[1 << 16];
    try (InputStream in = new FileInputStream(file)) {
      for (int n; (n = in.read(some)) > 0; ) sum.update(some, 0, n);
    }
    return hex(sum.digest()).equals(digest);
  }

  /** Opens Android's own install prompt. Called off, the button is there for another try. */
  synchronized void install(Activity from) {
    if (!state.equals("loaded")) return;
    state = "ready";
    Intent prompt = new Intent(Intent.ACTION_VIEW)
        .setDataAndType(Uri.parse("content://" + Handout.AT + "/Infall.apk"), Handout.TYPE)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    from.runOnUiThread(() -> {
      try {
        from.startActivity(prompt);
      } catch (RuntimeException e) { // nothing here can install apps
        synchronized (this) {
          state = "failed";
        }
      }
    });
  }

  private void load(String from, OutputStream to, long most, boolean shown) throws IOException {
    HttpURLConnection line = (HttpURLConnection) new URL(from).openConnection();
    line.setConnectTimeout(15_000);
    line.setReadTimeout(30_000);
    line.setRequestProperty("User-Agent", "Infall"); // and not the name of the phone
    try (InputStream in = line.getInputStream()) {
      byte[] some = new byte[1 << 16];
      long all = 0;
      for (int n; (n = in.read(some)) > 0; ) {
        all += n;
        if (all > most) throw new IOException("the answer is too long");
        to.write(some, 0, n);
        if (shown) synchronized (this) {
          part = (double) all / most;
        }
      }
    } finally {
      line.disconnect();
    }
  }

  private static String hex(byte[] bytes) {
    StringBuilder text = new StringBuilder();
    for (byte b : bytes) text.append(String.format("%02x", b));
    return text.toString();
  }
}
