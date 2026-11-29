package app.mono.player

import android.app.Activity
import android.content.Intent
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * `window.MonoUpdate` in the page: downloads a new APK from the release and
 * opens the system installer with it. Android installs it over the running
 * app only when it is signed with the same key, and asks the user to allow
 * Mono to install apps the first time.
 */
class UpdateBridge(private val activity: Activity, private val webView: WebView) {
  @Volatile private var busy = false

  private val dir get() = File(activity.cacheDir, "updates")

  /** Leftovers from an earlier update. */
  fun clean() {
    dir.listFiles()?.forEach { it.delete() }
  }

  @JavascriptInterface
  fun install(url: String, version: String) {
    if (busy) return
    if (!url.startsWith("https://github.com/") && !url.startsWith("https://objects.githubusercontent.com/")) {
      send(JSONObject().put("error", "Not a GitHub download"))
      return
    }
    busy = true
    Thread {
      try {
        val apk = File(dir, "mono-$version.apk")
        if (!apk.exists()) download(url, apk)
        activity.runOnUiThread { openInstaller(apk) }
        send(JSONObject().put("done", true))
      } catch (e: Exception) {
        send(JSONObject().put("error", e.message ?: "Download failed"))
      } finally {
        busy = false
      }
    }.start()
  }

  private fun download(url: String, apk: File) {
    dir.mkdirs()
    val part = File(dir, "${apk.name}.part")
    val conn = URL(url).openConnection() as HttpURLConnection
    conn.connectTimeout = 15_000
    conn.readTimeout = 30_000
    conn.instanceFollowRedirects = true
    try {
      if (conn.responseCode != 200) throw Exception("GitHub answered ${conn.responseCode}")
      val total = conn.contentLengthLong
      var got = 0L
      var shown = -1
      conn.inputStream.use { input ->
        part.outputStream().use { out ->
          val buf = ByteArray(64 * 1024)
          while (true) {
            val n = input.read(buf)
            if (n < 0) break
            out.write(buf, 0, n)
            got += n
            if (total > 0) {
              val pct = (got * 100 / total).toInt()
              if (pct != shown) {
                shown = pct
                send(JSONObject().put("progress", got.toDouble() / total))
              }
            }
          }
        }
      }
      if (total > 0 && got != total) throw Exception("Download cut short")
      if (!part.renameTo(apk)) throw Exception("Couldn't save the download")
    } finally {
      conn.disconnect()
      part.delete()
    }
  }

  private fun openInstaller(apk: File) {
    val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", apk)
    val intent = Intent(Intent.ACTION_VIEW)
      .setDataAndType(uri, "application/vnd.android.package-archive")
      .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    activity.startActivity(intent)
  }

  private fun send(detail: JSONObject) {
    webView.post {
      webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('mono:update',{detail:$detail}))", null)
    }
  }
}
