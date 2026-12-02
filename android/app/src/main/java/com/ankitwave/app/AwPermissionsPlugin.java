package com.ankitwave.app;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * The two permissions AnkitWave genuinely needs, asked in plain language from
 * inside the app instead of silently at boot:
 *
 *  1. POST_NOTIFICATIONS  — Android 13+ keeps the media notification (and with
 *     it the media foreground service) hidden unless this is granted, so
 *     playback dies with the screen off.
 *  2. Ignore battery optimisations — Doze / OEM task killers (MIUI, Realme,
 *     Vivo…) freeze background audio even with a foreground service running.
 *
 * Nothing else is requested: no storage, no mic, no location, no phone state.
 */
@CapacitorPlugin(
        name = "AwPermissions",
        permissions = {
                @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
        })
public class AwPermissionsPlugin extends Plugin {

    private static final String PREFS = "aw_perms";
    private static final String KEY_ASKED_NOTIFICATIONS = "asked_notifications";

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private boolean askedBefore() {
        return prefs().getBoolean(KEY_ASKED_NOTIFICATIONS, false);
    }

    private void markAsked() {
        prefs().edit().putBoolean(KEY_ASKED_NOTIFICATIONS, true).apply();
    }

    /* ─────────────────────────── status ─────────────────────────── */

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(buildStatus());
    }

    private JSObject buildStatus() {
        JSObject out = new JSObject();
        out.put("sdk", Build.VERSION.SDK_INT);
        out.put("notifications", notificationState());
        out.put("battery", batteryState());
        return out;
    }

    /**
     * granted   → allowed
     * prompt    → we can still show the system dialog
     * blocked   → denied for good, only Settings can fix it
     */
    private String notificationState() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return "granted";
        boolean granted = ContextCompat.checkSelfPermission(
                getContext(), Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        if (granted) return "granted";

        Activity activity = getActivity();
        boolean rationale = activity != null && ActivityCompat.shouldShowRequestPermissionRationale(
                activity, Manifest.permission.POST_NOTIFICATIONS);
        if (rationale || !askedBefore()) return "prompt";
        return "blocked";
    }

    private String batteryState() {
        try {
            PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            if (pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName())) {
                return "granted";
            }
            return "prompt";
        } catch (Exception e) {
            return "unsupported";
        }
    }

    /* ─────────────────────── notification ask ─────────────────────── */

    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            call.resolve(buildStatus());
            return;
        }
        if ("granted".equals(notificationState())) {
            call.resolve(buildStatus());
            return;
        }
        markAsked();
        requestPermissionForAlias("notifications", call, "notificationsResult");
    }

    @PermissionCallback
    private void notificationsResult(PluginCall call) {
        if (call == null) return;
        // Once the dialog has been answered the system tells us for good.
        call.resolve(buildStatus());
    }

    /* ───────────────────────── battery ask ───────────────────────── */

    @PluginMethod
    public void requestBattery(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("no activity");
            return;
        }
        try {
            Intent intent = new Intent(
                    Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                    Uri.parse("package:" + getContext().getPackageName()));
            activity.startActivity(intent);
        } catch (Exception e) {
            // Some OEM ROMs do not answer that intent — open the list instead.
            try {
                activity.startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
            } catch (Exception ignored) {
                /* nothing left to try */
            }
        }
        call.resolve(buildStatus());
    }

    /* ───────────────────────── fallbacks ───────────────────────── */

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("no activity");
            return;
        }
        try {
            Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            activity.startActivity(intent);
        } catch (Exception e) {
            openAppSettings(call);
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("no activity");
            return;
        }
        try {
            activity.startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
        } catch (Exception ignored) {
            /* ignore */
        }
        call.resolve();
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("no activity");
            return;
        }
        try {
            Intent intent = new Intent(
                    Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + getContext().getPackageName()));
            activity.startActivity(intent);
        } catch (Exception ignored) {
            /* ignore */
        }
        call.resolve();
    }
}
