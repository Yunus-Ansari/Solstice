package com.solstice.game;

import android.content.pm.PackageManager;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** Its presence in the page tells the game that it runs on a TV (src/storage/tv.ts) */
    private static class Tv {

        @JavascriptInterface
        public boolean isTv() {
            return true;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Playing with a controller does not touch the screen, which would let it go dark
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        WebView view = getBridge().getWebView();
        if (getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK)) {
            view.addJavascriptInterface(new Tv(), "SolsticeTv");
        }

        // Back closes what is open in the game, or pauses it; only the title screen leaves the app
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                view.evaluateJavascript("Boolean(window.solsticeBack && window.solsticeBack())", (handled) -> {
                    if (!"true".equals(handled)) moveTaskToBack(true);
                });
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        // On a TV nobody taps the picture first, and only what has focus hears the controller
        getBridge().getWebView().requestFocus();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus) return;
        // The whole screen is the game; a swipe from the edge shows the system bars for a moment
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        boolean handled = super.dispatchKeyEvent(event);
        // Otherwise Android turns the B button into Back
        return handled || KeyEvent.isGamepadButton(event.getKeyCode());
    }
}
