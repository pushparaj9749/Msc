package com.ankitwave.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.Comparator;

/**
 * Native YouTube access: search, stream resolution and audio download.
 *
 * Why this exists (all three are impossible from the WebView):
 *
 *  1. **Dead mirrors.** Public Piped/Invidious instances die constantly; when
 *     they do, a web-only player goes silent. Here we talk to YouTube directly.
 *  2. **CORS.** `googlevideo.com` audio URLs send no `Access-Control-Allow-Origin`,
 *     so Web Audio cannot read them (no presets, no 8D) and playback often fails
 *     outright. Native code ignores CORS: when a URL is not readable we download
 *     the audio into the app cache and the WebView plays a same-origin file, so
 *     DSP, seeking and screen-off playback all keep working.
 *  3. **Search.** Same story — a dead mirror list used to mean an empty Home
 *     screen and no recommendations.
 *
 * Everything is fail-soft: errors reject the call and JS falls back.
 */
@CapacitorPlugin(name = "AwStream")
public class AwStreamPlugin extends Plugin {

    private static final String DIR = "aw-audio";
    private static final long MAX_FILE = 42L * 1024 * 1024;   // 42 MB per track
    private static final long MAX_TOTAL = 160L * 1024 * 1024; // 160 MB cache

    /* ───────────────────────── resolve ───────────────────────── */

    @PluginMethod
    public void resolve(final PluginCall call) {
        final String videoId = call.getString("videoId");
        if (videoId == null || videoId.length() != 11) {
            call.reject("bad video id");
            return;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                StringBuilder log = new StringBuilder();
                JSONObject audio = AwInnerTube.resolve(videoId, log);
                if (audio == null) {
                    call.reject("koi audio format nahi mila — " + trim(log.toString(), 220));
                    return;
                }
                try {
                    JSObject out = new JSObject();
                    out.put("url", audio.optString("url"));
                    out.put("itag", audio.optInt("itag"));
                    out.put("mime", audio.optString("mime"));
                    out.put("bitrate", audio.optLong("bitrate"));
                    out.put("bytes", audio.optLong("bytes"));
                    out.put("client", audio.optString("client"));
                    out.put("ext", audio.optString("ext", "m4a"));
                    out.put("title", audio.optString("title", ""));
                    out.put("artist", audio.optString("author", ""));
                    out.put("duration", audio.optInt("seconds", 0));
                    call.resolve(out);
                } catch (Exception e) {
                    call.reject("resolve failed: " + e.getMessage());
                }
            }
        }).start();
    }

    /** Native search — Home, recommendations and the search box all use this. */
    @PluginMethod
    public void search(final PluginCall call) {
        final String query = call.getString("query");
        if (query == null || query.trim().isEmpty()) {
            call.reject("empty query");
            return;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                StringBuilder log = new StringBuilder();
                JSONArray items = AwInnerTube.search(query.trim(), log);
                if (items.length() == 0) {
                    call.reject("search nahi chala — " + trim(log.toString(), 220));
                    return;
                }
                JSObject out = new JSObject();
                out.put("items", items);
                call.resolve(out);
            }
        }).start();
    }

    /** Sanity check a resolved URL before we spend data downloading it. */
    @PluginMethod
    public void checkUrl(final PluginCall call) {
        final String url = call.getString("url");
        if (url == null) {
            call.reject("url required");
            return;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
                    conn.setConnectTimeout(6000);
                    conn.setReadTimeout(6000);
                    conn.setRequestProperty("Range", "bytes=0-1");
                    conn.setRequestProperty("User-Agent", "com.google.android.youtube/19.44.38 (Linux; U; Android 13) gzip");
                    int code = conn.getResponseCode();
                    JSObject out = new JSObject();
                    out.put("status", code);
                    out.put("ok", code == 200 || code == 206);
                    out.put("type", conn.getContentType());
                    conn.disconnect();
                    call.resolve(out);
                } catch (Exception e) {
                    call.reject("check failed: " + e.getMessage());
                }
            }
        }).start();
    }

    private static String trim(String s, int max) {
        if (s == null) return "";
        String t = s.trim();
        return t.length() <= max ? t : t.substring(0, max) + "…";
    }

    /* ───────────────────────── download ───────────────────────── */

    @PluginMethod
    public void download(final PluginCall call) {
        final String videoId = call.getString("videoId");
        final String url = call.getString("url");
        final String ext = call.getString("ext", "m4a");
        if (videoId == null || url == null) {
            call.reject("videoId and url are required");
            return;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    call.resolve(downloadSync(videoId, url, ext));
                } catch (Exception e) {
                    call.reject("download failed: " + e.getMessage());
                }
            }
        }).start();
    }

    private File cacheDir() {
        File dir = new File(getContext().getCacheDir(), DIR);
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private JSObject downloadSync(String videoId, String url, String ext) throws Exception {
        File dir = cacheDir();
        prune(dir);
        File target = new File(dir, videoId + "." + ext);

        if (target.exists() && target.length() > 16384) {
            JSObject cached = new JSObject();
            cached.put("path", target.getAbsolutePath());
            cached.put("bytes", target.length());
            cached.put("cached", true);
            return cached;
        }

        File part = new File(dir, videoId + ".part");
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(9000);
        conn.setReadTimeout(20000);
        conn.setRequestProperty("User-Agent", "com.google.android.youtube/19.44.38 (Linux; U; Android 13) gzip");
        conn.setRequestProperty("Accept", "*/*");
        int code = conn.getResponseCode();
        if (code >= 400) throw new Exception("HTTP " + code);

        long total = conn.getContentLength();
        if (total > MAX_FILE) throw new Exception("file too big");

        InputStream in = new BufferedInputStream(conn.getInputStream());
        FileOutputStream out = new FileOutputStream(part);
        byte[] buf = new byte[32768];
        long done = 0;
        int lastPct = -1;
        int n;
        while ((n = in.read(buf)) > 0) {
            out.write(buf, 0, n);
            done += n;
            if (total > 0) {
                int pct = (int) (done * 100 / total);
                if (pct != lastPct && pct % 5 == 0) {
                    lastPct = pct;
                    JSObject p = new JSObject();
                    p.put("videoId", videoId);
                    p.put("pct", pct);
                    notifyListeners("progress", p);
                }
            }
            if (done > MAX_FILE) {
                in.close();
                out.close();
                part.delete();
                throw new Exception("file too big");
            }
        }
        out.flush();
        out.close();
        in.close();
        conn.disconnect();

        if (!part.renameTo(target)) {
            part.delete();
            throw new Exception("rename failed");
        }

        JSObject res = new JSObject();
        res.put("path", target.getAbsolutePath());
        res.put("bytes", target.length());
        res.put("cached", false);
        return res;
    }

    /** Keep the audio cache under MAX_TOTAL, oldest files first. */
    private void prune(File dir) {
        File[] files = dir.listFiles();
        if (files == null) return;
        long total = 0;
        for (File f : files) total += f.length();
        if (total <= MAX_TOTAL) return;
        Arrays.sort(files, new Comparator<File>() {
            @Override
            public int compare(File a, File b) {
                return Long.compare(a.lastModified(), b.lastModified());
            }
        });
        for (File f : files) {
            if (total <= MAX_TOTAL) break;
            long len = f.length();
            if (f.delete()) total -= len;
        }
    }

    /* ───────────────────────── housekeeping ───────────────────────── */

    @PluginMethod
    public void purge(PluginCall call) {
        File dir = cacheDir();
        File[] files = dir.listFiles();
        long freed = 0;
        if (files != null) {
            for (File f : files) {
                long len = f.length();
                if (f.delete()) freed += len;
            }
        }
        JSObject out = new JSObject();
        out.put("freed", freed);
        call.resolve(out);
    }

    @PluginMethod
    public void cacheInfo(PluginCall call) {
        File dir = cacheDir();
        File[] files = dir.listFiles();
        long total = 0;
        int count = 0;
        if (files != null) {
            for (File f : files) {
                total += f.length();
                count += 1;
            }
        }
        JSObject out = new JSObject();
        out.put("bytes", total);
        out.put("files", count);
        call.resolve(out);
    }
}
