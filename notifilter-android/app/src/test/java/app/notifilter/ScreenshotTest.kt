package app.notifilter

import android.app.Notification
import android.graphics.Bitmap
import android.os.Looper
import android.os.Process
import android.service.notification.StatusBarNotification
import android.view.View
import androidx.test.core.app.ApplicationProvider
import com.google.android.material.bottomnavigation.BottomNavigationView
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Renders screens to PNG for a visual check. Only runs when -Dshots=<dir> is set. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-xxhdpi")
class ScreenshotTest {
    private val dir = System.getProperty("shots")

    private fun shot(v: View, name: String) {
        val w = v.rootView.width; val h = v.rootView.height
        val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        v.rootView.draw(android.graphics.Canvas(b))
        File(dir, "$name.png").outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    @Test fun screens() {
        if (dir == null) return
        val ctx = ApplicationProvider.getApplicationContext<android.app.Application>()
        Repo.init(ctx)
        val svc = Robolectric.setupService(FilterService::class.java)
        var id = 0
        fun post(pkg: String, title: String, text: String) {
            val n = Notification.Builder(ctx, "c").setContentTitle(title).setContentText(text)
                .setSmallIcon(android.R.drawable.ic_dialog_info).build()
            @Suppress("DEPRECATION")
            svc.onNotificationPosted(StatusBarNotification(pkg, pkg, ++id, null, 1000, 1000, 0, n, Process.myUserHandle(), System.currentTimeMillis()))
        }
        val sms = "com.google.android.apps.messaging"
        post(sms, "GP", "Get 30GB internet at only 299Tk for 30 days! Dial *121*3#")
        post(sms, "bKash", "Your bKash verification code is 482913")
        post(sms, "Robi Offer", "Special: 40 min + 2GB at Tk 59")
        post(sms, "Mom", "Come home early today")
        post("com.pathao.driver", "Pathao", "Rate your last trip experience")
        post("com.pathao.driver", "New ride request", "Pickup: Banani 11, 1.2 km away")
        shadowOf(Looper.getMainLooper()).idle()

        val ac = Robolectric.buildActivity(MainActivity::class.java).setup()
        val main = ac.get()
        val nav = main.findViewById<BottomNavigationView>(R.id.bottom_nav)
        for ((tab, name) in listOf(R.id.nav_home to "1-home", R.id.nav_rules to "2-rules", R.id.nav_log to "3-log")) {
            nav.selectedItemId = tab
            shadowOf(Looper.getMainLooper()).idle()
            shot(main.window.decorView, name)
        }
        val ed = Robolectric.buildActivity(RuleEditActivity::class.java,
            RuleEditActivity.edit(main, Repo.rulesSnapshot().first { it.presetTag == Presets.TAG_SMS_OPERATOR }.id)).setup().get()
        shadowOf(Looper.getMainLooper()).idle()
        shot(ed.window.decorView, "4-rule-edit")
        val ad = Robolectric.buildActivity(AppDetailActivity::class.java, AppDetailActivity.open(main, "com.pathao.driver")).setup().get()
        shadowOf(Looper.getMainLooper()).idle()
        shot(ad.window.decorView, "5-app-detail")
    }
}
