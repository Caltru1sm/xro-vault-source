package cc.raione.xro.vault

import android.graphics.Color
import android.os.Bundle
import android.view.View
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // Light icons in both bars: what shows behind them is windowBackground,
    // the vault's top-bar colour, which is dark in its light theme too.
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
    )
    super.onCreate(savedInstanceState)

    // Android 15+ draws an app targeting SDK 35+ edge to edge, and wry makes
    // the WebView the whole content view, so without this the page runs under
    // the status bar. The container is padded natively rather than in CSS: the
    // vault has no safe-area handling, and older WebViews do not report
    // system-bar insets to CSS at all.
    //
    // The keyboard counts too, because edge-to-edge also turns off
    // adjustResize, and without it the keyboard covers the password and amount
    // fields. The insets are consumed so the WebView cannot pad a second time.
    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      )
      val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
      view.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
      WindowInsetsCompat.CONSUMED
    }
  }
}
