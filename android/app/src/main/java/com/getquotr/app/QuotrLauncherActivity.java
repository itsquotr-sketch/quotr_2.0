package com.getquotr.app;

import android.content.Intent;
import android.net.Uri;

import com.google.androidbrowserhelper.trusted.LauncherActivity;

/**
 * Opens Quotr email links (confirm email, reset password, team invites,
 * job notices) in the app.
 *
 * Those emails link to the website host, app.get-quotr.com. The manifest
 * claims those paths, and this moves them to the Android app host
 * (play.get-quotr.com), where the app runs in app mode.
 */
public class QuotrLauncherActivity extends LauncherActivity {
    static final String WEBSITE_HOST = "app.get-quotr.com";
    static final String APP_HOST = "play.get-quotr.com";

    @Override
    protected Uri getUrlForIntent(Intent intent) {
        Uri uri = super.getUrlForIntent(intent);
        if (uri != null
                && "https".equalsIgnoreCase(uri.getScheme())
                && WEBSITE_HOST.equalsIgnoreCase(uri.getHost())) {
            return uri.buildUpon().authority(APP_HOST).build();
        }
        return uri;
    }
}
