package app.notifilter

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

class FilterService : NotificationListenerService() {

    companion object {
        @Volatile var instance: FilterService? = null
        /** Tap targets of recently blocked notifications so "Show again" can open them. */
        val restoreIntents = object : LinkedHashMap<String, PendingIntent>(64, 0.75f, true) {
            override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, PendingIntent>?) = size > 150
        }

        fun isEnabled(ctx: Context) = NotificationManagerCompat.getEnabledListenerPackages(ctx).contains(ctx.packageName)

        /**
         * Android sometimes keeps access "on" but never binds the listener (after an app update,
         * or on Xiaomi/Oppo/Vivo/Realme). Toggling the component forces the system to bind again.
         */
        fun forceRebind(ctx: Context) {
            val cn = ComponentName(ctx, FilterService::class.java)
            val pm = ctx.packageManager
            runCatching {
                pm.setComponentEnabledSetting(cn, android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DISABLED, android.content.pm.PackageManager.DONT_KILL_APP)
                pm.setComponentEnabledSetting(cn, android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_ENABLED, android.content.pm.PackageManager.DONT_KILL_APP)
            }
            runCatching { requestRebind(cn) }
        }
    }

    private val handler = Handler(Looper.getMainLooper())
    private val lastBlockAt = HashMap<String, Long>()

    override fun onListenerConnected() {
        Repo.init(applicationContext)
        instance = this
        Repo.serviceConnected = true
        SmsApps.refresh(this)
        Repo.clearOnline()
        runCatching { activeNotifications }.getOrNull()?.let { list ->
            // First pass: work out online state; second: clean up what's already in the shade.
            list.forEach { sbn -> if (sbn.packageName != packageName) NotiInfo.from(sbn).takeIf { it.ongoing }?.let { Repo.updateOngoing(it) } }
            list.forEach { handle(it, initial = true) }
        }
        Repo.notifyChanged()
        OnlineTileService.refresh(this)
    }

    override fun onListenerDisconnected() {
        instance = null
        Repo.serviceConnected = false
        Repo.notifyChanged()
        runCatching { requestRebind(ComponentName(this, FilterService::class.java)) }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        Repo.init(applicationContext)
        Repo.lastEventAt = System.currentTimeMillis()
        runCatching { handle(sbn, initial = false) }
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification) {
        if (Repo.removeOngoing(sbn.packageName, sbn.key)) onOnlineChanged()
    }

    private fun onOnlineChanged() {
        Repo.notifyChanged()
        OnlineTileService.refresh(this)
    }

    /** Re-checks everything currently in the shade. Returns what was seen and decided. */
    fun scanNow(): List<Pair<NotiInfo, Decision?>> =
        (runCatching { activeNotifications }.getOrNull() ?: emptyArray()).mapNotNull { sbn ->
            if (sbn.packageName == packageName) null
            else NotiInfo.from(sbn) to runCatching { handle(sbn, initial = true) }.getOrNull()
        }

    private fun hasChildren(sbn: StatusBarNotification): Boolean =
        runCatching { activeNotifications }.getOrNull()?.any {
            it.key != sbn.key && it.packageName == sbn.packageName && it.groupKey == sbn.groupKey &&
                (it.notification.flags and Notification.FLAG_GROUP_SUMMARY) == 0
        } ?: false

    private fun handle(sbn: StatusBarNotification, initial: Boolean): Decision? {
        if (sbn.packageName == packageName) return null
        val info = NotiInfo.from(sbn)

        if (info.ongoing) {
            if (!initial && Repo.updateOngoing(info)) onOnlineChanged()
            // Ongoing/foreground notifications (music, navigation, "you're online") can't be
            // dismissed reliably, so we only use them to detect online state.
            if (Repo.skipOngoing) return null
        }
        if (info.title.isBlank() && info.body.isBlank()) return null
        if (!Repo.enabled) {
            val d = Decision(false, "Filtering is paused")
            if (!initial) Repo.addLog(info, d)
            return d
        }
        if (info.groupSummary && hasChildren(sbn)) {
            // "3 new messages" summaries: remove them only once their children are gone.
            // (A summary with no children is a normal notification and gets filtered below.)
            scheduleOrphanCheck(info.pkg)
            return null
        }

        val d = Engine.decide(info)
        if (d.block) {
            info.contentIntent?.let { synchronized(restoreIntents) { restoreIntents[info.key] = it } }
            cancelNotification(sbn.key)
            lastBlockAt[info.pkg] = System.currentTimeMillis()
            scheduleOrphanCheck(info.pkg)
        }
        if (!initial || d.block) Repo.addLog(info, d)
        return d
    }

    private fun scheduleOrphanCheck(pkg: String) {
        handler.postDelayed({ runCatching { cancelOrphanSummaries(pkg) } }, 800)
    }

    private fun cancelOrphanSummaries(pkg: String) {
        val last = lastBlockAt[pkg] ?: return
        if (System.currentTimeMillis() - last > 15_000) return
        val mine = activeNotifications?.filter { it.packageName == pkg } ?: return
        val isSummary = { s: StatusBarNotification -> (s.notification.flags and Notification.FLAG_GROUP_SUMMARY) != 0 }
        mine.filter(isSummary).forEach { summary ->
            val children = mine.filter { it.key != summary.key && !isSummary(it) && it.groupKey == summary.groupKey }
            if (children.isEmpty()) cancelNotification(summary.key)
        }
    }
}

/** Quick Settings tile: "I'm online" manual switch (pull down your shade → edit tiles → add it). */
class OnlineTileService : TileService() {
    companion object {
        fun refresh(ctx: Context) {
            runCatching { requestListeningState(ctx, ComponentName(ctx, OnlineTileService::class.java)) }
        }
    }

    override fun onStartListening() { Repo.init(applicationContext); update() }

    override fun onClick() {
        Repo.init(applicationContext)
        Repo.manualOnline = !Repo.manualOnline
        update()
    }

    private fun update() {
        val t = qsTile ?: return
        t.state = if (Repo.manualOnline) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        t.label = "I'm online"
        if (Build.VERSION.SDK_INT >= 29) {
            val auto = Repo.onlineTrackedApps().any { Repo.isAutoOnline(it) }
            t.subtitle = if (Repo.manualOnline) "On (manual)" else if (auto) "Auto: online" else "Off"
        }
        t.updateTile()
    }
}

object Notifier {
    private const val CHANNEL = "restored"

    fun showAgain(ctx: Context, e: LogEntry): Boolean {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            nm.createNotificationChannel(NotificationChannel(CHANNEL, "Re-shown notifications", NotificationManager.IMPORTANCE_DEFAULT))
        }
        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return false
        val pi = synchronized(FilterService.restoreIntents) { FilterService.restoreIntents[e.key] }
            ?: ctx.packageManager.getLaunchIntentForPackage(e.pkg)?.let {
                PendingIntent.getActivity(ctx, e.pkg.hashCode(), it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            }
        val label = AppsCache.label(ctx, e.pkg)
        val n = NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_filter)
            .setContentTitle(if (e.title.isBlank()) label else "${e.title} · $label")
            .setContentText(e.text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(e.text))
            .setAutoCancel(true)
            .apply { pi?.let { setContentIntent(it) } }
            .build()
        return runCatching { nm.notify(e.id.toInt(), n); true }.getOrDefault(false)
    }

    fun openApp(ctx: Context, pkg: String) {
        ctx.packageManager.getLaunchIntentForPackage(pkg)?.let { ctx.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
    }
}
