package com.ankitwave.app;

import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

/**
 * Native stream resolver + downloader.
 *
 * Two problems this solves that JavaScript cannot:
 *
 *  1. **Dead mirrors.** Public Piped/Invidious instances die all the time and
 *     then nothing plays at all. Here the app talks to YouTube's own InnerTube
 *     endpoint from native code, so no community proxy is needed.
 *  2. **CORS.** `googlevideo.com` audio URLs carry no `Access-Control-Allow-Origin`,
 *     so a WebView cannot hand them to Web Audio (no presets, no 8D) and often
 *     cannot even play them. Native code is not bound by CORS: when a URL fails
 *     the browser probe we simply download the audio into the app cache and the
 *     WebView plays it as a same-origin file — DSP, seeking and screen-off
 *     playback all keep working.
 *
 * Everything is fail-soft: any error is a rejected call and JS falls back to the
 * mirrors or the YouTube embed.
 */
@CapacitorPlugin(name = "AwStream")
public class AwStreamPlugin extends Plugin {

    private static final String PLAYER_URL =
            "https://www.youtube.com/youtubei/v1/player?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8";
    private static final String DIR = "aw-audio";
    private static final long MAX_FILE = 42L * 1024 * 1024;   // 42 MB per track
    private static final long MAX_TOTAL = 160L * 1024 * 1024; // 160 MB cache

    private static final String ANDROID_UA =
            "com.google.android.youtube/19.44.38 (Linux; U; Android 13) gzip";
    private static final String IOS_UA =
            "com.google.ios.youtube/19.45.4 (iPhone16,2; U; CPU iOS 17_7_0 like Mac OS X)";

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
                try {
                    JSObject out = resolveAnyClient(videoId);
                    if (out == null) {
                        call.reject("no audio formats");
                        return;
                    }
                    call.resolve(out);
                } catch (Exception e) {
                    call.reject("resolve failed: " + e.getMessage());
                }
            }
        }).start();
    }

    private JSObject resolveAnyClient(String videoId) {
        String lastReason = "unknown";
        for (int i = 0; i < 4; i++) {
            try {
                JSObject out = resolveWithClient(videoId, i);
                if (out != null) return out;
                lastReason = "no url in client " + i;
            } catch (Exception e) {
                lastReason = "client " + i + ": " + e.getMessage();
            }
        }
        android.util.Log.w("AwStream", "resolve failed: " + lastReason);
        return null;
    }

    private String clientName(int idx) {
        switch (idx) {
            case 0:
                return "ANDROID";
            case 1:
                return "IOS";
            case 2:
                return "WEB_EMBEDDED_PLAYER";
            default:
                return "TVHTML5_SIMPLY_EMBEDDED_PLAYER";
        }
    }

    private String clientVersion(int idx) {
        switch (idx) {
            case 0:
                return "19.44.38";
            case 1:
                return "19.45.4";
            case 2:
                return "1.20241120.01.00";
            default:
                return "2.0";
        }
    }

    /** InnerTube client id used by YouTube's own headers (3 = ANDROID, 5 = IOS…). */
    private String clientIdHeader(int idx) {
        switch (idx) {
            case 0:
                return "3";
            case 1:
                return "5";
            case 2:
                return "56";
            default:
                return "85";
        }
    }

    private String userAgent(int idx) {
        if (idx == 0) return ANDROID_UA;
        if (idx == 1) return IOS_UA;
        return "Mozilla/5.0 (Linux; Android " + Build.VERSION.RELEASE + ") AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";
    }

    private JSObject resolveWithClient(String videoId, int idx) throws Exception {
        JSONObject client = new JSONObject();
        client.put("clientName", clientName(idx));
        client.put("clientVersion", clientVersion(idx));
        client.put("hl", "en");
        client.put("gl", "IN");
        client.put("userAgent", userAgent(idx));
        if (idx == 0) {
            client.put("androidSdkVersion", 33);
            client.put("osName", "Android");
            client.put("osVersion", "13");
        }

        JSONObject context = new JSONObject();
        context.put("client", client);

        JSONObject body = new JSONObject();
        body.put("context", context);
        body.put("videoId", videoId);
        body.put("contentCheckOk", true);
        body.put("racyCheckOk", true);

        HttpURLConnection conn = (HttpURLConnection) new URL(PLAYER_URL).openConnection();
        conn.setRequestMethod("POST");
        conn.setConnectTimeout(9000);
        conn.setReadTimeout(12000);
        conn.setDoOutput(true);
        conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
        conn.setRequestProperty("User-Agent", userAgent(idx));
        conn.setRequestProperty("X-Youtube-Client-Name", clientIdHeader(idx));
        conn.setRequestProperty("X-Youtube-Client-Version", clientVersion(idx));
        conn.setRequestProperty("Accept", "application/json");

        OutputStream os = conn.getOutputStream();
        os.write(body.toString().getBytes("UTF-8"));
        os.close();

        int code = conn.getResponseCode();
        InputStream in = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
        if (in == null) throw new Exception("HTTP " + code);
        String text = readAll(in);
        conn.disconnect();

        JSONObject json = new JSONObject(text);

        JSONObject status = json.optJSONObject("playabilityStatus");
        String statusName = status != null ? status.optString("status", "") : "";
        if (!"OK".equals(statusName)) {
            String reason = status != null ? status.optString("reason", "") : "";
            throw new Exception("playability " + statusName + " " + reason);
        }

        JSONObject streaming = json.optJSONObject("streamingData");
        if (streaming == null) throw new Exception("no streamingData");

        List<JSObject> candidates = new ArrayList<JSObject>();
        collect(candidates, streaming.optJSONArray("adaptiveFormats"), idx);
        collect(candidates, streaming.optJSONArray("formats"), idx);
        if (candidates.isEmpty()) throw new Exception("empty formats");

        // Prefer m4a (best WebView support), then highest bitrate.
        JSObject best = null;
        for (JSObject c : candidates) {
            if (best == null) { best = c; continue; }
            boolean cMp4 = c.optString("mime", "").contains("mp4");
            boolean bMp4 = best.optString("mime", "").contains("mp4");
            if (cMp4 != bMp4) { if (cMp4) best = c; continue; }
            if (c.optLong("bitrate", 0) > best.optLong("bitrate", 0)) best = c;
        }
        return best;
    }

    private void collect(List<JSObject> out, JSONArray formats, int clientIdx) {
        if (formats == null) return;
        for (int i = 0; i < formats.length(); i++) {
            JSONObject f = formats.optJSONObject(i);
            if (f == null) continue;
            String mime = f.optString("mimeType", "");
            if (!mime.startsWith("audio/")) continue;
            String url = f.optString("url", "");
            if (url.isEmpty()) continue; // signatureCipher cannot be used from here
            JSObject o = new JSObject();
            o.put("url", url);
            o.put("itag", f.optInt("itag", 0));
            o.put("mime", mime);
            o.put("bitrate", f.optLong("bitrate", 0));
            o.put("bytes", parseLong(f.optString("contentLength", "0")));
            o.put("client", clientName(clientIdx));
            o.put("ext", mime.contains("webm") ? "webm" : "m4a");
            out.add(o);
        }
    }

    private long parseLong(String s) {
        try {
            return Long.parseLong(s.trim());
        } catch (Exception e) {
            return 0;
        }
    }

    private String readAll(InputStream raw) throws Exception {
        BufferedInputStream in = new BufferedInputStream(raw);
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int n;
        while ((n = in.read(chunk)) > 0) buf.write(chunk, 0, n);
        in.close();
        return buf.toString("UTF-8");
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
                    JSObject out = downloadSync(call, videoId, url, ext);
                    call.resolve(out);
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

    private JSObject downloadSync(PluginCall call, String videoId, String url, String ext) throws Exception {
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
        conn.setRequestProperty("User-Agent", ANDROID_UA);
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
