package com.ankitwave.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Permissions are asked by the app itself (explain-then-ask sheet in
        // Settings → Permissions), never silently at boot: POST_NOTIFICATIONS
        // for the media notification / foreground service and battery
        // optimisation exemption for screen-off playback.
        registerPlugin(AwPermissionsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
