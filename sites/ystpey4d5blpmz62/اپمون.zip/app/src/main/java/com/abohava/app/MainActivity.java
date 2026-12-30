package com.abohava.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import com.adivery.sdk.Adivery;
import com.adivery.sdk.AdiveryListener;

public class MainActivity extends Activity {

    private static final String TAG = "FireToPhantom";

    // Adivery (ادیوری) - طبق پنل و مستندات رسمی
    private static final String APP_KEY = "f6c97805-889f-491f-b8da-57ceb5e9a7e8";
    private static final String REWARDED_PLACEMENT = "f6c97805-889f-491f-b8da-57ceb5e9a7e8";

    private WebView web;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private volatile boolean adBusy = false;
    private Object adToken = new Object();

    private final AdiveryListener adListener = new AdiveryListener() {
        @Override
        public void onRewardedAdLoaded(String placementId) {
            if (!REWARDED_PLACEMENT.equals(placementId)) return;
            Log.i(TAG, "rewarded ad loaded");
            // نمایش تبلیغ بلافاصله بعد از بارگذاری (با تاخیر کوتاه روی UI thread)
            ui.postDelayed(() -> showRewardedNow(), 250);
        }

        @Override
        public void onRewardedAdShown(String placementId) {
            Log.i(TAG, "rewarded ad shown");
            js("window.onAdShown && window.onAdShown();");
        }

        @Override
        public void onRewardedAdClosed(String placementId, boolean isRewarded) {
            if (!REWARDED_PLACEMENT.equals(placementId)) return;
            adBusy = false;
            if (isRewarded) {
                // جایزه سمت کلاینت داده می‌شود: +۲۰ سکه
                js("window.onAdRewarded && window.onAdRewarded(20);");
            } else {
                js("window.onAdError && window.onAdError('تبلیغ کامل دیده نشد؛ جایزه‌ای داده نشد.');");
            }
        }

        @Override
        public void log(String placementId, String message) {
            if (!REWARDED_PLACEMENT.equals(placementId) || message == null) return;
            String m = message.toLowerCase();
            boolean isError = m.contains("error") || m.contains("fail") || m.contains("no ad")
                    || m.contains("not loaded") || m.contains("no fill") || m.contains("unavailable");
            if (adBusy && isError) {
                adBusy = false;
                js("window.onAdError && window.onAdError('تبلیغ در دسترس نیست. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.');");
            }
        }
    };

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // مقداردهی اولیه ادیوری
        Adivery.configure(getApplication(), APP_KEY);
        Adivery.addGlobalListener(adListener);

        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        web.setLayerType(View.LAYER_TYPE_HARDWARE, null);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);

        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");

        FrameLayout root = new FrameLayout(this);
        root.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        web.loadUrl("file:///android_asset/game.html");
        hideSystemUi();
    }

    private void showRewardedNow() {
        try {
            if (Adivery.isLoaded(REWARDED_PLACEMENT)) {
                Adivery.showAd(REWARDED_PLACEMENT);
            } else {
                adBusy = false;
                js("window.onAdError && window.onAdError('تبلیغ آماده نمایش نیست. دوباره تلاش کنید.');");
            }
        } catch (Throwable t) {
            Log.w(TAG, "showAd failed", t);
            adBusy = false;
            js("window.onAdError && window.onAdError('خطا در نمایش تبلیغ.');");
        }
    }

    private void startRewardedAd() {
        if (adBusy) return;
        adBusy = true;
        // اگر SDK پاسخی نداد، قفل بارگذاری بعد از ۲۵ ثانیه آزاد شود
        final Object token = new Object();
        adToken = token;
        ui.postDelayed(() -> {
            if (adBusy && adToken == token) {
                adBusy = false;
                js("window.onAdError && window.onAdError('تبلیغ در دسترس نیست. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.');");
            }
        }, 25000);
        try {
            if (Adivery.isLoaded(REWARDED_PLACEMENT)) {
                Adivery.showAd(REWARDED_PLACEMENT);
            } else {
                Adivery.prepareRewardedAd(this, REWARDED_PLACEMENT);
            }
        } catch (Throwable t) {
            Log.w(TAG, "prepareRewardedAd failed", t);
            adBusy = false;
            js("window.onAdError && window.onAdError('خطا در اتصال به سرویس تبلیغات.');");
        }
    }

    private void js(final String code) {
        ui.post(() -> {
            try {
                web.evaluateJavascript(code, null);
            } catch (Throwable t) {
                Log.w(TAG, "js failed", t);
            }
        });
    }

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    @Override
    protected void onPause() {
        js("window.onAppPause && window.onAppPause();");
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        hideSystemUi();
    }

    @Override
    public void onBackPressed() {
        // تصمیم‌گیری در سمت بازی: توقف، بازگشت یا خروج
        js("window.onAndroidBack && window.onAndroidBack();");
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.removeJavascriptInterface("AndroidBridge");
            web.destroy();
        }
        super.onDestroy();
    }

    /** پل جاوااسکریپت بین بازی و اندروید */
    public class Bridge {

        @JavascriptInterface
        public void watchAd() {
            ui.post(MainActivity.this::startRewardedAd);
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createOneShot(Math.max(10, Math.min(ms, 800)),
                            VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    v.vibrate(Math.max(10, Math.min(ms, 800)));
                }
            } catch (Throwable ignored) {
            }
        }

        @JavascriptInterface
        public void exitApp() {
            ui.post(MainActivity.this::finish);
        }

        @JavascriptInterface
        public boolean isAndroid() {
            return true;
        }
    }
}
