package io.github.reyishere.lifeprogress;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.Locale;

/** Formator's own native helpers: Android voice typing, the phone's text-to-speech voice, the home screen widget
 *  picture, and the buttons on the widget (they open the app with an action such as "water"). */
@CapacitorPlugin(name = "Formator")
public class FormatorPlugin extends Plugin {
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private static String pendingAction = null;

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> ttsReady = status == TextToSpeech.SUCCESS);
        if (getActivity() != null) take(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (take(intent)) {
            JSObject o = new JSObject();
            o.put("action", pendingAction);
            notifyListeners("launchAction", o, true);
        }
    }

    private boolean take(Intent i) {
        if (i == null) return false;
        String a = i.getStringExtra("formatorAction");
        if (a == null) return false;
        pendingAction = a;
        i.removeExtra("formatorAction");
        return true;
    }

    @PluginMethod
    public void takeLaunchAction(PluginCall call) {
        JSObject o = new JSObject();
        o.put("action", pendingAction);
        pendingAction = null;
        call.resolve(o);
    }

    @PluginMethod
    public void listen(PluginCall call) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, call.getString("lang", "en-GB"));
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, call.getString("prompt", ""));
        try {
            startActivityForResult(call, i, "listenResult");
        } catch (ActivityNotFoundException e) {
            call.reject("No voice typing on this phone");
        }
    }

    @ActivityCallback
    private void listenResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) { call.reject("cancelled"); return; }
        ArrayList<String> m = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        JSObject o = new JSObject();
        o.put("text", m != null && !m.isEmpty() ? m.get(0) : "");
        call.resolve(o);
    }

    @PluginMethod
    public void speak(PluginCall call) {
        if (tts == null || !ttsReady) { call.reject("Voice not ready"); return; }
        tts.setLanguage(Locale.forLanguageTag(call.getString("lang", "en-GB")));
        tts.speak(call.getString("text", ""), TextToSpeech.QUEUE_FLUSH, null, "f" + System.currentTimeMillis());
        call.resolve();
    }

    @PluginMethod
    public void updateWidget(PluginCall call) {
        try {
            byte[] png = Base64.decode(call.getString("png", ""), Base64.DEFAULT);
            File f = new File(getContext().getFilesDir(), "widget.png");
            try (FileOutputStream out = new FileOutputStream(f)) { out.write(png); }
            FormatorWidget.refresh(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
    }
}
