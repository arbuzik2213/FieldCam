package game.fieldcam.range;
import android.webkit.WebView;
public class Main extends android.app.Activity {
    WebView view;
    public void onCreate(android.os.Bundle state){
        super.onCreate(state);
        view=new WebView(this);
        view.getSettings().setJavaScriptEnabled(true);
        view.setKeepScreenOn(true);
        setContentView(view);
        view.loadUrl("file:///android_asset/index.html");
    }
    public void onWindowFocusChanged(boolean focus){
        super.onWindowFocusChanged(focus);
        if(focus) getWindow().getDecorView().setSystemUiVisibility(5894);
    }
    protected void onPause(){view.onPause();super.onPause();}
    protected void onResume(){super.onResume();view.onResume();}
}
