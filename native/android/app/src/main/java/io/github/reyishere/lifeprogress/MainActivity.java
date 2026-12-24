package io.github.reyishere.lifeprogress;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FormatorPlugin.class); // voice input, spoken cues, home screen widget, widget buttons
        super.onCreate(savedInstanceState);
    }
}
