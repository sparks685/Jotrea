package com.sparky.jotrea;

import android.app.Activity;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

@CapacitorPlugin(name = "JotreaReview")
public class JotreaReviewPlugin extends Plugin {
    private ReviewManager manager;
    private ReviewInfo pending;

    @PluginMethod
    public void prepare(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            pending = null;
            try {
                manager = ReviewManagerFactory.create(getContext());
                manager.requestReviewFlow().addOnCompleteListener(task -> {
                    if (!task.isSuccessful()) { call.reject("Unavailable"); return; }
                    pending = task.getResult();
                    call.resolve();
                });
            } catch (RuntimeException unavailable) { call.reject("Unavailable"); }
        });
    }

    @PluginMethod
    public void request(PluginCall call) {
        Activity host = getActivity();
        host.runOnUiThread(() -> {
            ReviewInfo info = pending;
            pending = null;
            if (info != null && !host.isFinishing() && !host.isDestroyed() && host.hasWindowFocus()) {
                try { manager.launchReviewFlow(host, info); }
                catch (RuntimeException unavailable) { /* Normal app use continues. */ }
            }
            call.resolve();
        });
    }
}
