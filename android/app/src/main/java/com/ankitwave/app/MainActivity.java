package com.ankitwave.app;

import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Permissions are asked by the app itself (explain-then-ask sheet in
        // Settings → Permissions), never silently at boot: POST_NOTIFICATIONS
        // for the media notification / foreground service and battery
        // optimisation exemption for screen-off playback.
        registerPlugin(AwPermissionsPlugin.class);
        // Native YouTube stream resolver + downloader (no CORS, no mirrors).
        registerPlugin(AwStreamPlugin.class);
        super.onCreate(savedInstanceState);

        // Android's autoplay policy blocks <audio>/<video>/iframe audio that is
        // not started by a *fresh* tap. Every stream here is resolved first
        // (hundreds of ms, sometimes seconds) and only then played, so the
        // gesture is already stale by the time play() runs — the element simply
        // refuses to start and the app looks broken even though the URL is fine.
        tuneWebView();
    }

    private void tuneWebView() {
        try {
            WebView web = getBridge().getWebView();
            if (web == null) return;
            WebSettings s = web.getSettings();
            s.setMediaPlaybackRequiresUserGesture(false);
            s.setDomStorageEnabled(true);
            s.setJavaScriptEnabled(true);
            // keep playing when the WebView loses focus (screen off / minimise)
            web.setKeepScreenOn(false);
        } catch (Exception ignored) {
            /* bridge not ready — Capacitor defaults still apply */
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        tuneWebView();
    }
}
