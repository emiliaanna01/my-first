package app.notifilter

import android.app.Notification
import android.os.Looper
import android.service.notification.StatusBarNotification
import android.os.Process
import androidx.recyclerview.widget.RecyclerView
import androidx.test.core.app.ApplicationProvider
import com.google.android.material.bottomnavigation.BottomNavigationView
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class UiSmokeTest {
    private fun idle() = shadowOf(Looper.getMainLooper()).idle()

    @Test fun allScreensOpen() {
        val main = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        idle()
        val nav = main.findViewById<BottomNavigationView>(R.id.bottom_nav)
        for (id in listOf(R.id.nav_apps, R.id.nav_rules, R.id.nav_log, R.id.nav_home)) {
            nav.selectedItemId = id
            idle()
        }
        // Presets were installed on first start.
        val rules = Repo.rulesSnapshot()
        assertTrue(rules.any { it.presetTag == Presets.TAG_SMS_OPERATOR })
        assertTrue(rules.any { it.presetTag == Presets.TAG_PATHAO_ALLOW })

        Robolectric.buildActivity(AppDetailActivity::class.java, AppDetailActivity.open(main, "com.pathao.driver")).setup().pause().stop().destroy()
        Robolectric.buildActivity(RuleEditActivity::class.java, RuleEditActivity.edit(main, rules.first().id)).setup().get()
        Robolectric.buildActivity(RuleEditActivity::class.java, RuleEditActivity.create(main, null, RuleAction.BLOCK)).setup().get()
        idle()
    }

    @Test fun serviceBlocksOperatorPromoAndLogsIt() {
        val ctx = ApplicationProvider.getApplicationContext<android.app.Application>()
        Repo.init(ctx)
        Repo.clearLog()
        val svc = Robolectric.setupService(FilterService::class.java)
        fun post(pkg: String, title: String, text: String, id: Int) {
            val n = Notification.Builder(ctx, "c").setContentTitle(title).setContentText(text)
                .setSmallIcon(android.R.drawable.ic_dialog_info).build()
            @Suppress("DEPRECATION")
            val sbn = StatusBarNotification(pkg, pkg, id, null, 1000, 1000, 0, n, Process.myUserHandle(), System.currentTimeMillis())
            svc.onNotificationPosted(sbn)
        }
        post("com.google.android.apps.messaging", "GP", "Get 30GB at 299Tk! Dial *121*3#", 1)
        post("com.google.android.apps.messaging", "Mom", "Come home early", 2)
        // A lone notification flagged as a group summary (some apps do this) must still be filtered.
        val lone = Notification.Builder(ctx, "c").setContentTitle("BTC Falls").setContentText("BTC falls below \$59000")
            .setGroup("alerts").setGroupSummary(true).setSmallIcon(android.R.drawable.ic_dialog_info).build()
        @Suppress("DEPRECATION")
        svc.onNotificationPosted(StatusBarNotification("com.kubi.kucoin", "com.kubi.kucoin", 3, null, 1000, 1000, 0, lone, Process.myUserHandle(), System.currentTimeMillis()))
        idle()
        assertTrue(Repo.logSnapshot().first { it.title == "BTC Falls" }.blocked)
        assertTrue(Repo.lastEventAt > 0)
        Repo.clearLog()
        post("com.google.android.apps.messaging", "GP", "Get 30GB at 299Tk! Dial *121*3#", 11)
        post("com.google.android.apps.messaging", "Mom", "Come home early", 12)
        idle()
        val log = Repo.logSnapshot()
        assertEquals(2, log.size)
        assertTrue(log.first { it.title == "GP" }.blocked)
        assertTrue(!log.first { it.title == "Mom" }.blocked)

        // The log screen renders these rows.
        val main = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        main.findViewById<BottomNavigationView>(R.id.bottom_nav).selectedItemId = R.id.nav_log
        idle()
        val list = main.findViewById<RecyclerView>(R.id.list)
        assertEquals(2, list.adapter!!.itemCount)
    }
}
