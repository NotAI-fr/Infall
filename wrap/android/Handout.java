package fr.notai.infall;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Lets Android's installer read the downloaded update: that one file, and nobody else. */
public class Handout extends ContentProvider {
  static final String AT = "fr.notai.infall.update";
  static final String TYPE = "application/vnd.android.package-archive";

  private File file() { return new File(getContext().getCacheDir(), "update.apk"); }

  @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
    return ParcelFileDescriptor.open(file(), ParcelFileDescriptor.MODE_READ_ONLY);
  }

  @Override public Cursor query(Uri uri, String[] columns, String where, String[] with, String order) {
    MatrixCursor answer = new MatrixCursor(new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
    answer.addRow(new Object[] {"Infall.apk", file().length()});
    return answer;
  }

  @Override public boolean onCreate() { return true; }
  @Override public String getType(Uri uri) { return TYPE; }
  @Override public Uri insert(Uri uri, ContentValues values) { return null; }
  @Override public int delete(Uri uri, String where, String[] with) { return 0; }
  @Override public int update(Uri uri, ContentValues values, String where, String[] with) { return 0; }
}
