package es.losrisas.app

import android.Manifest
import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import java.util.concurrent.atomic.AtomicInteger

class MainActivity : Activity() {
    private lateinit var web: WebView
    private var pendingRequest: PermissionRequest? = null
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private val appUrl = "https://los-risas-familia-2xzf.onrender.com/"
    private val fileChooserRequestCode = 72
    private val notificationPermissionRequestCode = 73
    private val channelId = "los_risas_messages"
    private val callChannelId = "los_risas_calls"
    private val notificationIds = AtomicInteger(1000)
    private var testRingtone: Ringtone? = null
    private var callRingtone: Ringtone? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(11, 20, 26)
        window.navigationBarColor = Color.rgb(11, 20, 26)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isStatusBarContrastEnforced = false
            window.isNavigationBarContrastEnforced = false
        }

        createNotificationChannel()
        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.databaseEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = true
        web.overScrollMode = WebView.OVER_SCROLL_NEVER
        web.isVerticalScrollBarEnabled = false
        web.isHorizontalScrollBarEnabled = false
        web.addJavascriptInterface(AndroidBridge(), "AndroidBridge")
        web.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                if (url?.startsWith(appUrl) == true) {
                    view?.evaluateJavascript(
                        "document.documentElement.classList.add('native-app');" +
                            "document.body?.classList.add('native-app');",
                        null
                    )
                }
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                return try {
                    val chooserIntent = fileChooserParams?.createIntent()
                        ?: Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "*/*"
                        }
                    @Suppress("DEPRECATION")
                    startActivityForResult(chooserIntent, fileChooserRequestCode)
                    true
                } catch (_: Exception) {
                    this@MainActivity.filePathCallback?.onReceiveValue(null)
                    this@MainActivity.filePathCallback = null
                    false
                }
            }

            override fun onPermissionRequest(request: PermissionRequest) {
                val needed = mutableListOf<String>()
                if (request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&
                    ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.CAMERA)
                }
                if (request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&
                    ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.RECORD_AUDIO)
                }
                if (needed.isEmpty()) request.grant(request.resources)
                else {
                    pendingRequest = request
                    ActivityCompat.requestPermissions(this@MainActivity, needed.toTypedArray(), 71)
                }
            }

            override fun onPermissionRequestCanceled(request: PermissionRequest) {
                if (pendingRequest == request) pendingRequest = null
            }
        }

        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
        setContentView(web)
        if (savedInstanceState == null) {
            val firstLaunch = !getSharedPreferences("los_risas_app", MODE_PRIVATE).getBoolean("welcome_seen", false)
            val target = intent.getStringExtra("notification_url")
                ?: if (firstLaunch) appUrl + "welcome.html" else appUrl + "chats.html"
            web.loadUrl(target)
        } else web.restoreState(savedInstanceState)
        requestNotificationPermissionIfNeeded()
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33 && !hasNotificationPermission()) {
            ActivityCompat.requestPermissions(
                this,
                arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                notificationPermissionRequestCode
            )
        }
    }

    private fun hasNotificationPermission(): Boolean =
        Build.VERSION.SDK_INT < 33 ||
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
            val channel = NotificationChannel(channelId, "Mensajes y llamadas", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Avisos de mensajes y llamadas de Los Risas"
                enableVibration(true)
                vibrationPattern = longArrayOf(0, 250, 120, 250)
                setSound(sound, AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build())
            }
            val callSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
            val callChannel = NotificationChannel(callChannelId, "Llamadas entrantes", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Avisos de llamadas de voz y videollamadas de Los Risas"
                enableVibration(true)
                vibrationPattern = longArrayOf(0, 500, 250, 500, 250, 500)
                setSound(callSound, AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build())
            }
            getSystemService(NotificationManager::class.java).apply {
                createNotificationChannel(channel)
                createNotificationChannel(callChannel)
            }
        }
    }

    private fun openNotificationUrl(url: String?) {
        val safeUrl = url?.takeIf {
            it.startsWith("https://los-risas-familia-2xzf.onrender.com/") ||
                it.startsWith("https://los-risas-familia-2xzf.onrender.com?")
        } ?: appUrl
        if (::web.isInitialized) web.loadUrl(safeUrl)
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun hasNotificationPermission(): Boolean = this@MainActivity.hasNotificationPermission()

        private fun markWelcomeSeen() {
            getSharedPreferences("los_risas_app", MODE_PRIVATE)
                .edit().putBoolean("welcome_seen", true).apply()
        }

        @JavascriptInterface
        fun continueToLogin() {
            runOnUiThread {
                markWelcomeSeen()
                web.loadUrl(appUrl + "login.html")
            }
        }

        @JavascriptInterface
        fun continueToChats() {
            runOnUiThread {
                markWelcomeSeen()
                web.loadUrl(appUrl + "chats.html")
            }
        }

        @JavascriptInterface
        fun requestNotificationPermission() {
            runOnUiThread {
                if (Build.VERSION.SDK_INT >= 33 && !hasNotificationPermission()) {
                    ActivityCompat.requestPermissions(
                        this@MainActivity,
                        arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                        notificationPermissionRequestCode
                    )
                }
            }
        }

        @JavascriptInterface
        fun showNotification(title: String?, body: String?, url: String?) {
            runOnUiThread {
                if (!hasNotificationPermission()) return@runOnUiThread
                val safeUrl = url?.takeIf { it.startsWith("/") } ?: "/chats.html"
                val intent = Intent(this@MainActivity, MainActivity::class.java).apply {
                    flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
                    putExtra("notification_url", appUrl.trimEnd('/') + safeUrl)
                }
                val pending = PendingIntent.getActivity(
                    this@MainActivity,
                    notificationIds.get(),
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                val isCall = title?.contains("llamada", ignoreCase = true) == true
                val notification = NotificationCompat.Builder(this@MainActivity, if (isCall) callChannelId else channelId)
                    .setSmallIcon(android.R.drawable.ic_dialog_email)
                    .setContentTitle(title?.take(80)?.ifBlank { "Los Risas" } ?: "Los Risas")
                    .setContentText(body?.take(180) ?: "Tienes una novedad familiar")
                    .setStyle(NotificationCompat.BigTextStyle().bigText(body?.take(500) ?: "Tienes una novedad familiar"))
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setCategory(if (isCall) NotificationCompat.CATEGORY_CALL else NotificationCompat.CATEGORY_MESSAGE)
                    .setAutoCancel(!isCall)
                    .setOngoing(isCall)
                    .setContentIntent(pending)
                    .apply { if (isCall) setFullScreenIntent(pending, true) }
                    .build()
                try {
                    NotificationManagerCompat.from(this@MainActivity).notify(notificationIds.incrementAndGet(), notification)
                } catch (_: SecurityException) { }
            }
        }

        @JavascriptInterface
        fun startCallToneAndVibrate() {
            runOnUiThread {
                try {
                    if (callRingtone?.isPlaying != true) {
                        callRingtone = RingtoneManager.getRingtone(
                            this@MainActivity,
                            RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
                        )
                        if (Build.VERSION.SDK_INT >= 28) callRingtone?.isLooping = true
                        callRingtone?.play()
                    }
                } catch (_: Exception) { }
                try {
                    val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                    if (vibrator.hasVibrator()) {
                        val pattern = longArrayOf(0, 500, 250, 500, 250, 500)
                        if (Build.VERSION.SDK_INT >= 26) vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0))
                        else @Suppress("DEPRECATION") vibrator.vibrate(pattern, 0)
                    }
                } catch (_: Exception) { }
            }
        }

        @JavascriptInterface
        fun stopCallToneAndVibrate() {
            runOnUiThread {
                try { callRingtone?.stop() } catch (_: Exception) { }
                callRingtone = null
                try { (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator).cancel() } catch (_: Exception) { }
            }
        }

        @JavascriptInterface
        fun playToneAndVibrate() {
            runOnUiThread {
                try {
                    testRingtone?.stop()
                    testRingtone = RingtoneManager.getRingtone(
                        this@MainActivity,
                        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                    )
                    testRingtone?.play()
                } catch (_: Exception) { }
                try {
                    val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                    if (vibrator.hasVibrator()) {
                        if (Build.VERSION.SDK_INT >= 26) vibrator.vibrate(
                            VibrationEffect.createWaveform(longArrayOf(0, 220, 100, 220), -1)
                        ) else @Suppress("DEPRECATION") vibrator.vibrate(440)
                    }
                } catch (_: Exception) { }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        openNotificationUrl(intent.getStringExtra("notification_url"))
    }

    @Deprecated("Deprecated in Android API; retained for compatibility with the WebView chooser callback")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == fileChooserRequestCode) {
            val callback = filePathCallback ?: return
            val results = if (resultCode == RESULT_OK) WebChromeClient.FileChooserParams.parseResult(resultCode, data) else null
            callback.onReceiveValue(results)
            filePathCallback = null
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 71) {
            val request = pendingRequest
            if (request != null) {
                if (grantResults.isNotEmpty() && grantResults.all { it == PackageManager.PERMISSION_GRANTED }) request.grant(request.resources)
                else request.deny()
                pendingRequest = null
            }
        } else if (requestCode == notificationPermissionRequestCode) {
            web.evaluateJavascript(
                "window.dispatchEvent(new Event('android-notification-permission-changed'))",
                null
            )
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onBackPressed() {
        if (!::web.isInitialized) {
            moveTaskToBack(true)
            return
        }
        // El historial interno de WebView no representa la navegación de la app.
        web.evaluateJavascript(
            "(function(){return window.__losRisasHandleBack ? window.__losRisasHandleBack() : false})()"
        ) { handled ->
            if (handled != "true") moveTaskToBack(true)
        }
    }

    override fun onDestroy() {
        testRingtone?.stop()
        callRingtone?.stop()
        try { (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator).cancel() } catch (_: Exception) { }
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        pendingRequest?.deny()
        pendingRequest = null
        if (::web.isInitialized) web.destroy()
        super.onDestroy()
    }
}