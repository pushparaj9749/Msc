package com.ankitwave.app;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Minimal YouTube InnerTube client (player + search), no API key of our own, no
 * third-party proxy.
 *
 * Client order matters: `TVHTML5_SIMPLY_EMBEDDED_PLAYER` and `ANDROID_VR` are the
 * two clients that still hand out plain (non-ciphered) audio URLs without a PO
 * token, so they go first. Everything is best-effort: each attempt logs its own
 * failure reason into `log` so the in-app self-test can show what YouTube said.
 */
final class AwInnerTube {

    static final String KEY = "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8";
    private static final String PLAYER = "https://www.youtube.com/youtubei/v1/player?key=" + KEY;
    private static final String SEARCH = "https://www.youtube.com/youtubei/v1/search?key=" + KEY;

    private static final String TV_UA =
            "Mozilla/5.0 (PlayStation; PlayStation 4/12.00) AppleWebKit/605.1.15 (KHTML, like Gecko)";
    private static final String VR_UA =
            "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12; en_US; Quest 3 Build/SQ3A.220605.009.A1) gzip";
    private static final String IOS_UA =
            "com.google.ios.youtube/19.45.4 (iPhone16,2; U; CPU iOS 17_7_0 like Mac OS X)";
    private static final String ANDROID_UA =
            "com.google.android.youtube/19.44.38 (Linux; U; Android 13) gzip";
    private static final String WEB_UA =
            "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

    static final class Client {
        final String name;
        final String version;
        final String headerId;
        final String ua;
        final int sdk;

        Client(String name, String version, String headerId, String ua, int sdk) {
            this.name = name;
            this.version = version;
            this.headerId = headerId;
            this.ua = ua;
            this.sdk = sdk;
        }
    }

    /** Ordered best-first. */
    static final Client[] CLIENTS = new Client[] {
        new Client("TVHTML5_SIMPLY_EMBEDDED_PLAYER", "2.0", "85", TV_UA, 0),
        new Client("ANDROID_VR", "1.60.19", "28", VR_UA, 32),
        new Client("IOS", "19.45.4", "5", IOS_UA, 0),
        new Client("ANDROID", "19.44.38", "3", ANDROID_UA, 33),
        new Client("WEB_EMBEDDED_PLAYER", "1.20241120.01.00", "56", WEB_UA, 0),
        new Client("WEB", "2.20241126.01.00", "1", WEB_UA, 0),
        new Client("MWEB", "2.20241126.01.00", "2", WEB_UA, 0),
    };

    private static String visitorData = null;

    private AwInnerTube() {}

    /* ───────────────────────── context ───────────────────────── */

    private static JSONObject clientContext(Client c) throws Exception {
        JSONObject client = new JSONObject();
        client.put("clientName", c.name);
        client.put("clientVersion", c.version);
        client.put("hl", "en");
        client.put("gl", "IN");
        client.put("userAgent", c.ua);
        if (c.sdk > 0) {
            client.put("androidSdkVersion", c.sdk);
            client.put("osName", "Android");
            client.put("osVersion", String.valueOf(c.sdk));
        }
        String visitor = visitorData();
        if (visitor != null && !visitor.isEmpty()) client.put("visitorData", visitor);

        JSONObject context = new JSONObject();
        context.put("client", client);
        if ("TVHTML5_SIMPLY_EMBEDDED_PLAYER".equals(c.name) || "WEB_EMBEDDED_PLAYER".equals(c.name)) {
            JSONObject third = new JSONObject();
            third.put("embedUrl", "https://www.youtube.com/");
            context.put("thirdParty", third);
        }
        if ("WEB".equals(c.name) || "WEB_EMBEDDED_PLAYER".equals(c.name)) {
            JSONObject user = new JSONObject();
            user.put("lockedSafetyMode", false);
            context.put("user", user);
        }
        return context;
    }

    /** Visitor id raises the chance that YouTube answers at all. */
    private static synchronized String visitorData() {
        if (visitorData != null) return visitorData;
        try {
            HttpURLConnection conn = (HttpURLConnection) new URL("https://www.youtube.com/sw.js_data").openConnection();
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(6000);
            conn.setRequestProperty("User-Agent", WEB_UA);
            InputStream in = new BufferedInputStream(conn.getInputStream());
            String text = readAll(in);
            conn.disconnect();
            Matcher m = Pattern.compile("\"VISITOR_DATA\"\\s*:\\s*\"([^\"]+)\"").matcher(text);
            if (m.find()) visitorData = m.group(1);
        } catch (Exception e) {
            visitorData = "";
        }
        return visitorData;
    }

    /* ───────────────────────── transport ───────────────────────── */

    private static JSONObject post(String url, JSONObject body, Client c) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setRequestMethod("POST");
        conn.setConnectTimeout(9000);
        conn.setReadTimeout(12000);
        conn.setDoOutput(true);
        conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
        conn.setRequestProperty("User-Agent", c.ua);
        conn.setRequestProperty("X-Youtube-Client-Name", c.headerId);
        conn.setRequestProperty("X-Youtube-Client-Version", c.version);
        conn.setRequestProperty("Accept", "application/json");
        conn.setRequestProperty("X-Goog-Api-Format-Version", "2");
        String visitor = visitorData();
        if (visitor != null && !visitor.isEmpty()) conn.setRequestProperty("X-Goog-Visitor-Id", visitor);

        OutputStream os = conn.getOutputStream();
        os.write(body.toString().getBytes("UTF-8"));
        os.close();

        int code = conn.getResponseCode();
        InputStream in = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
        if (in == null) throw new Exception("HTTP " + code);
        String text = readAll(in);
        conn.disconnect();
        if (code >= 400) throw new Exception("HTTP " + code);
        return new JSONObject(text);
    }

    static String readAll(InputStream raw) throws Exception {
        BufferedInputStream in = new BufferedInputStream(raw);
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int n;
        while ((n = in.read(chunk)) > 0) buf.write(chunk, 0, n);
        in.close();
        return buf.toString("UTF-8");
    }

    /* ───────────────────────── player ───────────────────────── */

    static JSONObject resolve(String videoId, StringBuilder log) {
        for (Client c : CLIENTS) {
            try {
                JSONObject body = new JSONObject();
                body.put("context", clientContext(c));
                body.put("videoId", videoId);
                body.put("contentCheckOk", true);
                body.put("racyCheckOk", true);
                JSONObject playback = new JSONObject();
                JSONObject content = new JSONObject();
                content.put("html5Preference", "HTML5_PREF_WANTS");
                playback.put("contentPlaybackContext", content);
                body.put("playbackContext", playback);

                JSONObject res = post(PLAYER, body, c);
                JSONObject status = res.optJSONObject("playabilityStatus");
                String state = status != null ? status.optString("status", "") : "";
                if (!"OK".equals(state)) {
                    String reason = status != null ? status.optString("reason", "") : "";
                    log.append(c.name).append(": ").append(state.isEmpty() ? "no-status" : state);
                    if (!reason.isEmpty()) log.append(" (").append(reason).append(')');
                    log.append("; ");
                    continue;
                }
                JSONObject audio = pickAudio(res, c);
                if (audio != null) {
                    attachDetails(res, audio);
                    return audio;
                }
                log.append(c.name).append(": no-url; ");
            } catch (Exception e) {
                log.append(c.name).append(": ").append(e.getMessage()).append("; ");
            }
        }
        // every InnerTube client refused — ask the embed page itself
        return resolveFromEmbedPage(videoId, log);
    }

    /** Title/author/length come free with the player response — no extra call. */
    private static void attachDetails(JSONObject res, JSONObject audio) {
        try {
            JSONObject details = res.optJSONObject("videoDetails");
            if (details == null) return;
            audio.put("title", details.optString("title", ""));
            audio.put("author", details.optString("author", ""));
            audio.put("seconds", details.optInt("lengthSeconds", 0));
        } catch (Exception ignored) {
            /* optional */
        }
    }

    private static JSONObject pickAudio(JSONObject res, Client c) {
        JSONObject streaming = res.optJSONObject("streamingData");
        if (streaming == null) return null;

        JSONObject best = null;
        JSONArray[] lists = new JSONArray[] { streaming.optJSONArray("adaptiveFormats"), streaming.optJSONArray("formats") };
        for (JSONArray list : lists) {
            if (list == null) continue;
            for (int i = 0; i < list.length(); i++) {
                JSONObject f = list.optJSONObject(i);
                if (f == null) continue;
                String mime = f.optString("mimeType", "");
                if (!mime.startsWith("audio/")) continue;
                String url = f.optString("url", "");
                if (url.isEmpty()) continue; // signatureCipher — cannot use it here
                JSONObject cand = new JSONObject();
                try {
                    cand.put("url", url);
                    cand.put("itag", f.optInt("itag", 0));
                    cand.put("mime", mime);
                    cand.put("bitrate", f.optLong("bitrate", 0));
                    cand.put("bytes", parseLong(f.optString("contentLength", "0")));
                    cand.put("client", c.name);
                    cand.put("ext", mime.contains("webm") ? "webm" : "m4a");
                } catch (Exception e) {
                    continue;
                }
                if (best == null) {
                    best = cand;
                    continue;
                }
                boolean mp4 = mime.contains("mp4");
                boolean bestMp4 = best.optString("mime", "").contains("mp4");
                if (mp4 != bestMp4) {
                    if (mp4) best = cand;
                    continue;
                }
                if (cand.optLong("bitrate", 0) > best.optLong("bitrate", 0)) best = cand;
            }
        }
        return best;
    }

    /**
     * Last resort: the *embed page* itself. YouTube serves its own player
     * response inside `ytInitialPlayerResponse`, and URLs coming from the embed
     * client are usually plain (no PO token) because the embedded player has to
     * work without one.
     */
    static JSONObject resolveFromEmbedPage(String videoId, StringBuilder log) {
        try {
            String url = "https://www.youtube.com/embed/" + videoId + "?html5=1&autoplay=1";
            HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
            conn.setConnectTimeout(9000);
            conn.setReadTimeout(12000);
            conn.setRequestProperty("User-Agent", WEB_UA);
            conn.setRequestProperty("Accept-Language", "en-US,en;q=0.9");
            conn.setRequestProperty("Cookie", "CONSENT=YES+1");
            InputStream in = new BufferedInputStream(conn.getInputStream());
            String html = readAll(in);
            conn.disconnect();

            int marker = html.indexOf("ytInitialPlayerResponse");
            if (marker < 0) {
                log.append("embedpage: no player response; ");
                return null;
            }
            int start = html.indexOf('{', marker);
            if (start < 0) return null;
            String json = balancedJson(html, start);
            if (json == null) {
                log.append("embedpage: parse failed; ");
                return null;
            }
            JSONObject res = new JSONObject(json);
            JSONObject status = res.optJSONObject("playabilityStatus");
            String state = status != null ? status.optString("status", "") : "";
            if (!"OK".equals(state)) {
                log.append("embedpage: ").append(state).append("; ");
                return null;
            }
            JSONObject audio = pickAudio(res, new Client("EMBED_PAGE", "embed", "56", WEB_UA, 0));
            if (audio != null) {
                attachDetails(res, audio);
                return audio;
            }
            log.append("embedpage: no audio format; ");
        } catch (Exception e) {
            log.append("embedpage: ").append(e.getMessage()).append("; ");
        }
        return null;
    }

    /** Slice out a complete JSON object starting at `start`, string-aware. */
    private static String balancedJson(String text, int start) {
        int depth = 0;
        boolean inString = false;
        boolean escaped = false;
        for (int i = start; i < text.length(); i++) {
            char c = text.charAt(i);
            if (inString) {
                if (escaped) {
                    escaped = false;
                } else if (c == '\\') {
                    escaped = true;
                } else if (c == '"') {
                    inString = false;
                }
                continue;
            }
            if (c == '"') {
                inString = true;
            } else if (c == '{') {
                depth++;
            } else if (c == '}') {
                depth--;
                if (depth == 0) return text.substring(start, i + 1);
            }
        }
        return null;
    }

    /* ───────────────────────── search ───────────────────────── */

    static JSONArray search(String query, StringBuilder log) {
        for (Client c : CLIENTS) {
            try {
                JSONObject body = new JSONObject();
                body.put("context", clientContext(c));
                body.put("query", query);
                JSONObject res = post(SEARCH, body, c);
                JSONArray items = parseSearch(res);
                if (items.length() > 0) return items;
                log.append(c.name).append(": 0 results; ");
            } catch (Exception e) {
                log.append(c.name).append(": ").append(e.getMessage()).append("; ");
            }
        }
        return new JSONArray();
    }

    private static JSONArray parseSearch(JSONObject res) {
        JSONArray out = new JSONArray();
        JSONObject contents = res.optJSONObject("contents");
        if (contents == null) return out;
        JSONArray sections = null;
        JSONObject two = contents.optJSONObject("twoColumnSearchResultsRenderer");
        if (two != null) {
            JSONObject primary = two.optJSONObject("primaryContents");
            JSONObject list = primary != null ? primary.optJSONObject("sectionListRenderer") : null;
            sections = list != null ? list.optJSONArray("contents") : null;
        }
        if (sections == null) {
            JSONObject single = contents.optJSONObject("sectionListRenderer");
            sections = single != null ? single.optJSONArray("contents") : null;
        }
        if (sections == null) return out;

        for (int i = 0; i < sections.length() && out.length() < 24; i++) {
            JSONObject section = sections.optJSONObject(i);
            if (section == null) continue;
            JSONObject item = section.optJSONObject("itemSectionRenderer");
            if (item == null) continue;
            JSONArray rows = item.optJSONArray("contents");
            if (rows == null) continue;
            for (int j = 0; j < rows.length() && out.length() < 24; j++) {
                JSONObject row = rows.optJSONObject(j);
                if (row == null) continue;
                JSONObject video = row.optJSONObject("videoRenderer");
                if (video == null) continue;
                String id = video.optString("videoId", "");
                if (id.length() != 11) continue;
                String title = runsText(video.optJSONObject("title"));
                if (title.isEmpty()) continue;
                String artist = runsText(video.optJSONObject("ownerText"));
                if (artist.isEmpty()) artist = runsText(video.optJSONObject("longBylineText"));
                String length = "";
                JSONObject len = video.optJSONObject("lengthText");
                if (len != null) length = len.optString("simpleText", "");
                JSONObject o = new JSONObject();
                try {
                    o.put("id", id);
                    o.put("title", title);
                    o.put("artist", artist.isEmpty() ? "YouTube" : artist);
                    o.put("duration", parseDuration(length));
                } catch (Exception e) {
                    continue;
                }
                out.put(o);
            }
        }
        return out;
    }

    private static String runsText(JSONObject node) {
        if (node == null) return "";
        String simple = node.optString("simpleText", "");
        if (!simple.isEmpty()) return simple;
        JSONArray runs = node.optJSONArray("runs");
        if (runs == null || runs.length() == 0) return "";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < runs.length(); i++) {
            JSONObject r = runs.optJSONObject(i);
            if (r != null) sb.append(r.optString("text", ""));
        }
        return sb.toString().trim();
    }

    private static int parseDuration(String text) {
        if (text == null || text.isEmpty()) return 0;
        String[] parts = text.trim().split(":");
        try {
            if (parts.length == 2) return Integer.parseInt(parts[0]) * 60 + Integer.parseInt(parts[1]);
            if (parts.length == 3) {
                return Integer.parseInt(parts[0]) * 3600
                        + Integer.parseInt(parts[1]) * 60
                        + Integer.parseInt(parts[2]);
            }
        } catch (Exception e) {
            return 0;
        }
        return 0;
    }

    private static long parseLong(String s) {
        try {
            return Long.parseLong(s.trim());
        } catch (Exception e) {
            return 0;
        }
    }
}
