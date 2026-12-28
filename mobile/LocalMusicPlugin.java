package com.perso.sonora;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Size;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Sonora — la musique enregistrée dans le téléphone (stockage interne et carte SD), lue sans connexion.
 * Interroge la médiathèque d'Android (MediaStore) : titre, artiste, album, durée, n° de piste, année, pochette.
 * Les fichiers ne sont ni copiés ni modifiés ; l'appli les lit directement (adresse content://).
 */
@CapacitorPlugin(
    name = "LocalMusic",
    permissions = {
        @Permission(alias = "audio", strings = { Manifest.permission.READ_MEDIA_AUDIO }),
        @Permission(alias = "storage", strings = { Manifest.permission.READ_EXTERNAL_STORAGE })
    }
)
public class LocalMusicPlugin extends Plugin {

    private String permAlias() { return Build.VERSION.SDK_INT >= 33 ? "audio" : "storage"; }

    @PluginMethod
    public void permission(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", getPermissionState(permAlias()) == PermissionState.GRANTED);
        call.resolve(r);
    }

    @PluginMethod
    public void scan(PluginCall call) {
        if (getPermissionState(permAlias()) != PermissionState.GRANTED) {
            requestPermissionForAlias(permAlias(), call, "afterPermission");
            return;
        }
        runScan(call);
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState(permAlias()) == PermissionState.GRANTED) runScan(call);
        else call.reject("permission_denied");
    }

    private void runScan(final PluginCall call) {
        new Thread(() -> {
            try { call.resolve(query()); }
            catch (Exception e) { call.reject(e.getMessage() != null ? e.getMessage() : "scan_failed"); }
        }).start();
    }

    private static String clean(String s) {
        if (s == null) return "";
        s = s.trim();
        return "<unknown>".equalsIgnoreCase(s) ? "" : s;
    }

    private JSObject query() {
        ContentResolver cr = getContext().getContentResolver();
        Uri base = Build.VERSION.SDK_INT >= 29
            ? MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)          // stockage interne + carte SD
            : MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        String folderCol = Build.VERSION.SDK_INT >= 29 ? MediaStore.Audio.Media.RELATIVE_PATH : MediaStore.Audio.Media.DATA;
        String[] proj = {
            MediaStore.Audio.Media._ID, MediaStore.Audio.Media.TITLE, MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM, MediaStore.Audio.Media.ALBUM_ID, MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.TRACK, MediaStore.Audio.Media.YEAR, MediaStore.Audio.Media.DATE_ADDED,
            MediaStore.Audio.Media.DATE_MODIFIED, MediaStore.Audio.Media.SIZE, MediaStore.Audio.Media.MIME_TYPE,
            MediaStore.Audio.Media.DISPLAY_NAME, folderCol
        };
        // plus de 20 s, et pas les sonneries, notifications ni alarmes
        String sel = MediaStore.Audio.Media.DURATION + " >= 20000 AND " + MediaStore.Audio.Media.IS_RINGTONE + " = 0 AND "
            + MediaStore.Audio.Media.IS_NOTIFICATION + " = 0 AND " + MediaStore.Audio.Media.IS_ALARM + " = 0";
        JSArray list = new JSArray();
        Map<Long, String> art = new HashMap<>();
        File artDir = new File(getContext().getCacheDir(), "sonora-art");
        if (!artDir.exists()) artDir.mkdirs();
        try (Cursor c = cr.query(base, proj, sel, null, MediaStore.Audio.Media.DATE_ADDED + " DESC")) {
            if (c != null) {
                while (c.moveToNext()) {
                    long id = c.getLong(0);
                    Uri uri = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id);
                    long albumId = c.getLong(4);
                    int trk = c.getInt(6);
                    String name = c.getString(12), folder = c.getString(13);
                    if (folder != null && folder.contains("/") && Build.VERSION.SDK_INT < 29) folder = new File(folder).getParent();
                    JSObject t = new JSObject();
                    t.put("id", String.valueOf(id));
                    t.put("uri", uri.toString());
                    t.put("title", clean(c.getString(1)));
                    t.put("artist", clean(c.getString(2)));
                    t.put("album", clean(c.getString(3)));
                    t.put("albumId", String.valueOf(albumId));
                    t.put("duration", Math.round(c.getLong(5) / 1000.0));
                    t.put("track", trk % 1000);
                    t.put("disc", trk >= 1000 ? trk / 1000 : 0);
                    t.put("year", c.getInt(7));
                    t.put("added", c.getLong(8) * 1000L);
                    t.put("modified", c.getLong(9) * 1000L);
                    t.put("size", c.getLong(10));
                    t.put("mime", c.getString(11));
                    t.put("name", name == null ? "" : name);
                    t.put("folder", folder == null ? "" : folder);
                    if (!art.containsKey(albumId)) art.put(albumId, cover(cr, uri, albumId, artDir));
                    t.put("art", art.get(albumId));
                    list.put(t);
                }
            }
        }
        JSObject r = new JSObject();
        r.put("tracks", list);
        return r;
    }

    // une pochette par album, gardée en cache dans l'appli (jamais dans tes dossiers)
    private String cover(ContentResolver cr, Uri track, long albumId, File dir) {
        File f = new File(dir, albumId + ".jpg");
        if (f.exists() && f.length() > 0) return f.getAbsolutePath();
        File none = new File(dir, albumId + ".none");
        if (none.exists()) return "";
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                Bitmap b = cr.loadThumbnail(track, new Size(512, 512), null);
                try (OutputStream o = new FileOutputStream(f)) { b.compress(Bitmap.CompressFormat.JPEG, 88, o); }
            } else {
                Uri u = ContentUris.withAppendedId(Uri.parse("content://media/external/audio/albumart"), albumId);
                try (InputStream in = cr.openInputStream(u); OutputStream o = new FileOutputStream(f)) {
                    if (in == null) throw new Exception("none");
                    byte[] buf = new byte[16384]; int n;
                    while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
                }
            }
            return f.getAbsolutePath();
        } catch (Exception e) {
            try { f.delete(); none.createNewFile(); } catch (Exception ignored) { }
            return "";
        }
    }
}
