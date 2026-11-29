package app.notifilter

import android.Manifest
import android.app.Activity
import android.app.Application
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.res.ColorStateList
import android.os.Build
import android.text.format.DateUtils
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.materialswitch.MaterialSwitch

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        Repo.init(this)
    }
}

fun AppCompatActivity.setupEdgeToEdge(root: View, padBottom: Boolean = true) {
    enableEdgeToEdge()
    ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
        val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
        val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
        v.setPadding(bars.left, bars.top, bars.right, if (padBottom) maxOf(bars.bottom, ime.bottom) else 0)
        insets
    }
}

fun Context.toast(msg: String) = Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()

fun String.lines2list(): MutableList<String> = split('\n').map { it.trim() }.filter { it.isNotEmpty() }.toMutableList()

fun TextView.badge(text: String, fg: Int, bg: Int) {
    this.text = text
    setTextColor(ContextCompat.getColor(context, fg))
    backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(context, bg))
    visibility = if (text.isEmpty()) View.GONE else View.VISIBLE
}

fun TextView.neutralBadge(text: String) = badge(text, R.color.muted, R.color.allowed_bg).also {
    backgroundTintList = ColorStateList.valueOf(0x1F808080)
}

fun relTime(t: Long): String =
    DateUtils.getRelativeTimeSpanString(t, System.currentTimeMillis(), DateUtils.MINUTE_IN_MILLIS, DateUtils.FORMAT_ABBREV_RELATIVE).toString()

fun appsSummary(ctx: Context, pkgs: List<String>): String =
    if (pkgs.isEmpty()) "No app chosen" else pkgs.joinToString(", ") { AppsCache.label(ctx, it) }

fun ruleSummary(ctx: Context, r: Rule, showApps: Boolean = true): String {
    val parts = mutableListOf<String>()
    if (showApps) parts += appsSummary(ctx, r.packages)
    when (r.condition) {
        RuleCondition.WHEN_ONLINE -> parts += "only while online"
        RuleCondition.WHEN_OFFLINE -> parts += "only while offline"
        else -> {}
    }
    if (r.senders.isNotEmpty()) parts += "from: " + r.senders.take(6).joinToString(", ") + if (r.senders.size > 6) " +${r.senders.size - 6}" else ""
    if (r.keywords.isNotEmpty()) parts += "words: " + r.keywords.take(5).joinToString(", ") { it.removePrefix("re:") } + if (r.keywords.size > 5) " +${r.keywords.size - 5}" else ""
    if (r.channels.isNotEmpty()) parts += "channel: " + r.channels.joinToString(", ")
    if (r.senders.isEmpty() && r.keywords.isEmpty() && r.channels.isEmpty()) parts += "every notification"
    if (r.hits > 0) parts += "${r.hits} hits"
    return parts.joinToString(" · ")
}

/** Fills an item_rule row. */
fun bindRuleRow(v: View, r: Rule, showApps: Boolean = true) {
    val ctx = v.context
    val badge = v.findViewById<TextView>(R.id.badge)
    if (r.action == RuleAction.BLOCK) badge.badge("BLOCK", R.color.blocked, R.color.blocked_bg)
    else badge.badge("ALLOW", R.color.allowed, R.color.allowed_bg)
    v.findViewById<TextView>(R.id.title).text = r.name.ifBlank { "Untitled rule" }
    v.findViewById<TextView>(R.id.subtitle).text = ruleSummary(ctx, r, showApps)
    val sw = v.findViewById<MaterialSwitch>(R.id.toggle)
    sw.setOnCheckedChangeListener(null)
    sw.isChecked = r.enabled
    sw.setOnCheckedChangeListener { _, on -> r.enabled = on; Repo.upsertRule(r) }
    v.setOnClickListener { ctx.startActivity(RuleEditActivity.edit(ctx, r.id)) }
}

/** Fills an item_log row. */
fun bindLogRow(v: View, e: LogEntry) {
    val ctx = v.context
    v.findViewById<ImageView>(R.id.icon).setImageDrawable(AppsCache.icon(ctx, e.pkg))
    val badge = v.findViewById<TextView>(R.id.badge)
    if (e.blocked) badge.badge("BLOCKED", R.color.blocked, R.color.blocked_bg)
    else badge.badge("SHOWN", R.color.allowed, R.color.allowed_bg)
    val fb = when (e.feedback) { 1 -> " · 👍"; -1 -> " · 👎"; else -> "" }
    v.findViewById<TextView>(R.id.meta).text = "${AppsCache.label(ctx, e.pkg)} · ${relTime(e.time)}$fb"
    v.findViewById<TextView>(R.id.title).apply { text = e.title; visibility = if (e.title.isBlank()) View.GONE else View.VISIBLE }
    v.findViewById<TextView>(R.id.text).apply { text = e.text; visibility = if (e.text.isBlank()) View.GONE else View.VISIBLE }
    v.findViewById<TextView>(R.id.reason).text = e.reason
}

class SimpleAdapter<T>(
    private val layout: Int,
    private val bind: (View, T) -> Unit,
) : RecyclerView.Adapter<SimpleAdapter.VH>() {
    class VH(v: View) : RecyclerView.ViewHolder(v)

    var items: List<T> = emptyList()
        set(v) { field = v; notifyDataSetChanged() }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) =
        VH(LayoutInflater.from(parent.context).inflate(layout, parent, false))

    override fun getItemCount() = items.size
    override fun onBindViewHolder(holder: VH, position: Int) = bind(holder.itemView, items[position])
}

/** What you can do with one logged notification — this is how the app "learns". */
object LogActions {
    fun show(a: Activity, e: LogEntry) {
        val label = AppsCache.label(a, e.pkg)
        val actions = mutableListOf<Pair<String, () -> Unit>>()
        actions += "🚫  Block notifications like this…" to { a.startActivity(RuleEditActivity.prefill(a, e, RuleAction.BLOCK)) }
        actions += "✅  Always allow notifications like this…" to { a.startActivity(RuleEditActivity.prefill(a, e, RuleAction.ALLOW)) }
        if (e.sender.isNotBlank()) actions += "🚫  Block everything from “${e.sender}”" to {
            quickBlock(e.pkg, "sender", label) { it.senders.add(e.sender) }
            a.toast("Blocked sender “${e.sender}”")
        }
        if (e.channel.isNotBlank()) actions += "🚫  Block this type of $label notification (channel “${e.channel}”)" to {
            quickBlock(e.pkg, "channel", label) { it.channels.add(e.channel) }
            a.toast("Blocked channel “${e.channel}”")
        }
        actions += "👎  Unwanted — learn from this" to {
            Learner.train(e.pkg, "${e.title}\n${e.text}", unwanted = true)
            Repo.setFeedback(e, -1)
            a.toast(learnMsg(e.pkg, label))
        }
        actions += "👍  Wanted — learn from this" to {
            Learner.train(e.pkg, "${e.title}\n${e.text}", unwanted = false)
            Repo.setFeedback(e, 1)
            a.toast(learnMsg(e.pkg, label))
        }
        if (e.blocked) actions += "🔔  Show it again" to {
            if (Build.VERSION.SDK_INT >= 33 &&
                ContextCompat.checkSelfPermission(a, Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED
            ) {
                ActivityCompat.requestPermissions(a, arrayOf(Manifest.permission.POST_NOTIFICATIONS), 7)
                a.toast("Allow notifications, then tap Show again")
            } else if (!Notifier.showAgain(a, e)) a.toast("Couldn't show it — NotiFilter's notifications are turned off")
        }
        actions += "⚙️  $label filter settings" to { a.startActivity(AppDetailActivity.open(a, e.pkg)) }
        actions += "📋  Copy details (to share)" to {
            val cm = a.getSystemService(ClipboardManager::class.java)
            cm.setPrimaryClip(ClipData.newPlainText("notification", details(a, e)))
            a.toast("Copied")
        }

        MaterialAlertDialogBuilder(a)
            .setTitle(e.title.ifBlank { label })
            .setItems(actions.map { it.first }.toTypedArray()) { _, i -> actions[i].second() }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun learnMsg(pkg: String, label: String): String {
        val (bad, good) = Learner.stats(pkg)
        val needBad = (Learner.MIN_UNWANTED - bad).coerceAtLeast(0)
        val needGood = (Learner.MIN_WANTED - good).coerceAtLeast(0)
        return if (needBad == 0 && needGood == 0) "Learned. $label now filters by your feedback ($bad 👎 / $good 👍)."
        else "Noted ($bad 👎 / $good 👍). Learning starts after $needBad more 👎 and $needGood more 👍."
    }

    private fun quickBlock(pkg: String, kind: String, label: String, add: (Rule) -> Unit) {
        val tag = "quick-$kind:$pkg"
        val r = Repo.rulesSnapshot().firstOrNull { it.presetTag == tag } ?: Rule(
            name = if (kind == "sender") "$label: blocked senders" else "$label: blocked notification types",
            packages = mutableListOf(pkg), action = RuleAction.BLOCK, presetTag = tag,
        )
        add(r)
        r.senders = r.senders.distinct().toMutableList()
        r.channels = r.channels.distinct().toMutableList()
        Repo.upsertRule(r)
    }

    fun details(ctx: Context, e: LogEntry) = buildString {
        appendLine("App: ${AppsCache.label(ctx, e.pkg)} (${e.pkg})")
        if (e.sender.isNotBlank()) appendLine("Sender: ${e.sender}")
        if (e.title.isNotBlank()) appendLine("Title: ${e.title}")
        appendLine("Text: ${e.text}")
        if (e.channel.isNotBlank()) appendLine("Channel: ${e.channel}")
        appendLine("Result: ${if (e.blocked) "BLOCKED" else "SHOWN"} — ${e.reason}")
    }
}
