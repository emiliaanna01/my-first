package app.notifilter

import android.content.ClipboardManager
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.text.Editable
import android.text.TextWatcher
import android.view.View
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.fragment.app.Fragment
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.google.android.material.button.MaterialButton
import com.google.android.material.chip.Chip
import com.google.android.material.chip.ChipGroup
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.floatingactionbutton.ExtendedFloatingActionButton
import com.google.android.material.materialswitch.MaterialSwitch
import com.google.android.material.textfield.TextInputEditText
import com.google.android.material.textfield.TextInputLayout

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        setupEdgeToEdge(findViewById(R.id.root), padBottom = false)
        val nav = findViewById<BottomNavigationView>(R.id.bottom_nav)
        nav.setOnItemSelectedListener { item ->
            val f: Fragment = when (item.itemId) {
                R.id.nav_apps -> AppsFragment()
                R.id.nav_rules -> RulesFragment()
                R.id.nav_log -> LogFragment()
                else -> HomeFragment()
            }
            supportFragmentManager.beginTransaction().replace(R.id.content, f).commit()
            true
        }
        if (savedInstanceState == null) {
            supportFragmentManager.beginTransaction().replace(R.id.content, HomeFragment()).commit()
        }
    }
}

/** Base: re-render whenever data changes. */
abstract class LiveFragment(layout: Int) : Fragment(layout) {
    private val listener: () -> Unit = { if (isAdded) render() }
    abstract fun render()
    override fun onStart() { super.onStart(); Repo.addListener(listener); render() }
    override fun onStop() { super.onStop(); Repo.removeListener(listener) }
}

class HomeFragment : LiveFragment(R.layout.fragment_home) {
    private lateinit var v: View

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        v = view
        val ctx = requireContext()
        view.findViewById<MaterialButton>(R.id.btn_grant).setOnClickListener {
            val detail = if (Build.VERSION.SDK_INT >= 30) Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, ComponentName(ctx, FilterService::class.java).flattenToString())
            else null
            runCatching { startActivity(detail ?: Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) }
                .onFailure { startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) }
        }
        view.findViewById<MaterialButton>(R.id.btn_app_info).setOnClickListener {
            startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}")))
        }
        view.findViewById<MaterialSwitch>(R.id.sw_enabled).setOnCheckedChangeListener { b, on -> if (b.isPressed) Repo.enabled = on }
        view.findViewById<MaterialSwitch>(R.id.sw_online).setOnCheckedChangeListener { b, on ->
            if (b.isPressed) { Repo.manualOnline = on; OnlineTileService.refresh(ctx) }
        }
        view.findViewById<MaterialSwitch>(R.id.sw_skip_ongoing).setOnCheckedChangeListener { b, on -> if (b.isPressed) Repo.skipOngoing = on }
        view.findViewById<MaterialButton>(R.id.btn_presets).setOnClickListener {
            AppsCache.all(ctx, force = true)
            val found = Presets.applyPathao(ctx)
            Presets.applySmsOperators()
            ctx.toast(if (found.isEmpty()) "SMS rules applied. Pathao Drive wasn't found on this phone." else "Presets applied")
            render()
        }
        view.findViewById<MaterialButton>(R.id.btn_battery).setOnClickListener {
            runCatching {
                startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:${ctx.packageName}")))
            }.onFailure { startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }
        }
        view.findViewById<MaterialButton>(R.id.btn_export).setOnClickListener {
            startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain")
                .putExtra(Intent.EXTRA_TEXT, Repo.exportJson()), "Share rules"))
        }
        view.findViewById<MaterialButton>(R.id.btn_import).setOnClickListener { showImport() }
        view.findViewById<MaterialButton>(R.id.btn_fix).setOnClickListener {
            FilterService.forceRebind(ctx)
            ctx.toast("Reconnecting…")
            view.postDelayed({ render() }, 2500)
        }
        view.findViewById<MaterialButton>(R.id.btn_check).setOnClickListener { checkNow() }
        view.findViewById<MaterialButton>(R.id.btn_autostart).setOnClickListener { openAutostart() }
    }

    private var autoFixTried = false

    private fun checkNow() {
        val ctx = requireContext()
        val svc = FilterService.instance
        if (!FilterService.isEnabled(ctx)) { ctx.toast("Grant notification access first"); return }
        if (svc == null) {
            MaterialAlertDialogBuilder(ctx)
                .setTitle("Not connected")
                .setMessage("Android has access switched on, but hasn't started NotiFilter's listener, so nothing can be filtered.\n\n" +
                    "1. Tap Fix connection.\n2. If that doesn't help: Grant access → turn NotiFilter OFF and ON again.\n" +
                    "3. Xiaomi/Oppo/Vivo/Realme: allow Autostart and set Battery to “No restrictions”.\n4. Restart the phone.")
                .setPositiveButton("Fix connection") { _, _ -> FilterService.forceRebind(ctx); view?.postDelayed({ render() }, 2500) }
                .setNegativeButton("Close", null).show()
            return
        }
        val results = svc.scanNow()
        val text = if (results.isEmpty()) "No notifications in your notification shade right now."
        else results.joinToString("\n\n") { (info, d) ->
            val status = when {
                d == null -> "SKIPPED (ongoing / group header)"
                d.block -> "BLOCKED"
                else -> "SHOWN"
            }
            "$status · ${AppsCache.label(ctx, info.pkg)}\n${info.title} — ${info.body.replace('\n', ' ').take(90)}" +
                (d?.let { "\n→ ${it.reason}" } ?: "")
        }
        val blocked = results.count { it.second?.block == true }
        MaterialAlertDialogBuilder(ctx)
            .setTitle("Connected ✓ · removed $blocked now")
            .setMessage(text)
            .setPositiveButton("Close", null)
            .setNeutralButton("Copy") { _, _ ->
                ctx.getSystemService(ClipboardManager::class.java)
                    .setPrimaryClip(android.content.ClipData.newPlainText("NotiFilter check", text))
                ctx.toast("Copied — paste it to Claude if something looks wrong")
            }
            .show()
        render()
    }

    private fun openAutostart() {
        val ctx = requireContext()
        val intents = listOf(
            ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"),
            ComponentName("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"),
            ComponentName("com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"),
            ComponentName("com.oplus.safecenter", "com.oplus.safecenter.permission.startup.StartupAppListActivity"),
            ComponentName("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"),
            ComponentName("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"),
            ComponentName("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
            ComponentName("com.transsion.phonemaster", "com.cyin.himgr.autostart.AutoStartActivity"),
        ).map { Intent().setComponent(it) }
        val ok = intents.any { runCatching { startActivity(it) }.isSuccess }
        if (!ok) startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}")))
    }

    private fun showImport() {
        val ctx = requireContext()
        val til = TextInputLayout(ctx).apply { hint = "Paste rules text here"; setPadding(48, 16, 48, 0) }
        val et = TextInputEditText(til.context).apply { minLines = 4; maxLines = 10 }
        til.addView(et)
        val clip = ctx.getSystemService(ClipboardManager::class.java).primaryClip
            ?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(ctx)?.toString().orEmpty()
        if (clip.trimStart().startsWith("{")) et.setText(clip)
        MaterialAlertDialogBuilder(ctx)
            .setTitle("Import rules")
            .setView(til)
            .setPositiveButton("Import") { _, _ ->
                runCatching { Repo.importJson(et.text.toString()) }
                    .onSuccess { ctx.toast("Imported $it rules") }
                    .onFailure { ctx.toast("That doesn't look like NotiFilter rules") }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    override fun render() {
        val ctx = context ?: return
        val granted = FilterService.isEnabled(ctx)
        val title = v.findViewById<TextView>(R.id.access_title)
        val body = v.findViewById<TextView>(R.id.access_body)
        val grant = v.findViewById<MaterialButton>(R.id.btn_grant)
        when {
            granted && Repo.serviceConnected -> {
                title.text = "✅ Filtering is active"
                body.text = "NotiFilter can see your notifications and removes the ones your rules block."
                grant.text = "Access settings"
            }
            granted -> {
                title.text = "⚠️ Access is on, but not connected"
                body.text = "Android hasn't started the filter yet, so nothing is being blocked. Tap Fix connection. " +
                    "If it stays like this: Access settings → switch NotiFilter off and on, allow Autostart, or restart the phone."
                grant.text = "Access settings"
                if (!autoFixTried) { autoFixTried = true; FilterService.forceRebind(ctx); v.postDelayed({ if (isAdded) render() }, 2500) }
            }
            else -> {
                title.text = "Step 1 · Allow notification access"
                body.text = "Tap Grant access and switch NotiFilter on.\n\nSwitch greyed out (“Restricted setting”)? Tap App info → ⋮ (top-right) → Allow restricted settings, then try again."
                grant.text = "Grant access"
            }
        }
        v.findViewById<TextView>(R.id.diag).text = when {
            !granted -> ""
            !Repo.serviceConnected -> "Status: not connected"
            Repo.lastEventAt == 0L -> "Status: connected · waiting for the next notification"
            else -> "Status: connected · last notification received ${relTime(Repo.lastEventAt)}"
        }
        v.findViewById<MaterialButton>(R.id.btn_fix).visibility = if (granted && !Repo.serviceConnected) View.VISIBLE else View.GONE
        v.findViewById<MaterialSwitch>(R.id.sw_enabled).isChecked = Repo.enabled
        v.findViewById<MaterialSwitch>(R.id.sw_online).isChecked = Repo.manualOnline
        v.findViewById<MaterialSwitch>(R.id.sw_skip_ongoing).isChecked = Repo.skipOngoing
        val (blocked, shown) = Repo.todayCounts()
        v.findViewById<TextView>(R.id.stats).text = "Today: $blocked blocked · $shown shown"

        val tracked = Repo.onlineTrackedApps().filter { AppsCache.isInstalled(ctx, it) }
        v.findViewById<TextView>(R.id.online_apps).text = if (tracked.isEmpty()) "No app uses “only while online” rules yet."
        else tracked.joinToString("\n") { p ->
            val auto = Repo.isAutoOnline(p)
            val on = Repo.isOnline(p)
            "• ${AppsCache.label(ctx, p)}: ${if (on) "ONLINE" else "offline"}" +
                (if (auto) " (detected)" else if (on) " (manual switch)" else "")
        }

        val pathao = Presets.findPathaoDrive(ctx)
        v.findViewById<TextView>(R.id.preset_status).text = buildString {
            if (pathao.isNotEmpty()) append("• Pathao Drive (${pathao.joinToString()}): order/offer alerts only while you're online; everything else blocked.")
            else append("• Pathao Drive isn't installed (or has a different name). Install it, then tap Re-apply — or open it in the Apps tab.")
            append("\n• SMS: GP, Robi, Banglalink, Airtel, Teletalk promos and pack offers blocked. OTP / verification codes always shown.")
        }
    }
}

class AppsFragment : LiveFragment(R.layout.fragment_list) {
    private val adapter = SimpleAdapter<AppItem>(R.layout.item_app) { v, a -> bindApp(v, a) }
    private var all: List<AppItem> = emptyList()
    private var query = ""
    private var showSystem = false

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        val ctx = requireContext()
        val header = view.findViewById<LinearLayout>(R.id.header)
        val search = EditText(ctx).apply { hint = "Search apps"; isSingleLine = true }
        header.addView(search)
        val chip = Chip(ctx).apply { text = "Show system apps"; isCheckable = true }
        header.addView(chip)
        search.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {}
            override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {}
            override fun afterTextChanged(s: Editable?) { query = s.toString().trim().lowercase(); render() }
        })
        chip.setOnCheckedChangeListener { _, on -> showSystem = on; render() }
        view.findViewById<RecyclerView>(R.id.list).apply { layoutManager = LinearLayoutManager(ctx); adapter = this@AppsFragment.adapter }
        view.findViewById<TextView>(R.id.empty).apply { text = "Scanning installed apps…"; visibility = View.VISIBLE }
        Thread {
            val list = AppsCache.all(ctx, force = true)
            activity?.runOnUiThread { all = list; view.findViewById<TextView>(R.id.empty).visibility = View.GONE; render() }
        }.start()
    }

    private fun bindApp(v: View, a: AppItem) {
        val ctx = v.context
        v.findViewById<ImageView>(R.id.icon).setImageDrawable(AppsCache.icon(ctx, a.pkg))
        v.findViewById<TextView>(R.id.title).text = a.label
        v.findViewById<TextView>(R.id.subtitle).text = a.pkg
        val rules = Repo.rulesSnapshot().count { r -> r.packages.contains(a.pkg) || (SmsApps.isSmsApp(a.pkg) && r.packages.contains(SMS_APPS)) }
        val s = Repo.appSettings(a.pkg)
        val badge = v.findViewById<TextView>(R.id.badge)
        when {
            s?.blockUnmatched == true -> badge.badge("allow-list", R.color.blocked, R.color.blocked_bg)
            rules > 0 -> badge.badge("$rules rule${if (rules > 1) "s" else ""}", R.color.allowed, R.color.allowed_bg)
            else -> badge.text = "".also { badge.visibility = View.GONE }
        }
        v.setOnClickListener { startActivity(AppDetailActivity.open(ctx, a.pkg)) }
    }

    override fun render() {
        if (all.isEmpty()) return
        val seen = Repo.logSnapshot().groupingBy { it.pkg }.eachCount()
        val configured = Repo.rulesSnapshot().flatMap { it.packages }.toSet() + Repo.allAppSettings().map { it.pkg }
        adapter.items = all
            .filter { showSystem || !it.system || it.launchable || it.pkg in seen || it.pkg in configured || SmsApps.isSmsApp(it.pkg) }
            .filter { query.isEmpty() || it.label.lowercase().contains(query) || it.pkg.contains(query) }
            .sortedWith(compareByDescending<AppItem> { it.pkg in configured || (SmsApps.isSmsApp(it.pkg) && SMS_APPS in configured) }
                .thenByDescending { seen[it.pkg] ?: 0 }
                .thenBy { it.label.lowercase() })
    }
}

class RulesFragment : LiveFragment(R.layout.fragment_list) {
    private val adapter = SimpleAdapter<Rule>(R.layout.item_rule) { v, r -> bindRuleRow(v, r) }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        val ctx = requireContext()
        view.findViewById<LinearLayout>(R.id.header).addView(TextView(ctx).apply {
            text = "Allow rules are checked first, then Block rules, then what each app learned from you."
            setTextAppearance(com.google.android.material.R.style.TextAppearance_Material3_BodySmall)
            setPadding(0, 0, 0, 8)
        })
        view.findViewById<RecyclerView>(R.id.list).apply { layoutManager = LinearLayoutManager(ctx); adapter = this@RulesFragment.adapter }
        view.findViewById<ExtendedFloatingActionButton>(R.id.fab).apply {
            visibility = View.VISIBLE
            text = "New rule"
            setOnClickListener { startActivity(RuleEditActivity.create(ctx, null, RuleAction.BLOCK)) }
        }
    }

    override fun render() {
        val rules = Repo.rulesSnapshot().sortedBy { if (it.action == RuleAction.ALLOW) 0 else 1 }
        adapter.items = rules
        view?.findViewById<TextView>(R.id.empty)?.apply {
            text = "No rules yet. Tap New rule, or block something from the Log."
            visibility = if (rules.isEmpty()) View.VISIBLE else View.GONE
        }
    }
}

class LogFragment : LiveFragment(R.layout.fragment_list) {
    private val adapter = SimpleAdapter<LogEntry>(R.layout.item_log) { v, e ->
        bindLogRow(v, e)
        v.setOnClickListener { LogActions.show(requireActivity(), e) }
    }
    private var filter = 0 // 0 all, 1 blocked, 2 shown

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        val ctx = requireContext()
        val header = view.findViewById<LinearLayout>(R.id.header)
        val row = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL; gravity = android.view.Gravity.CENTER_VERTICAL }
        val group = ChipGroup(ctx).apply { isSingleSelection = true; isSelectionRequired = true }
        listOf("All", "Blocked", "Shown").forEachIndexed { i, label ->
            group.addView(Chip(ctx).apply {
                text = label; isCheckable = true; isChecked = i == 0; id = View.generateViewId()
                setOnClickListener { filter = i; render() }
            })
        }
        row.addView(group, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        row.addView(MaterialButton(ctx, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
            text = "Clear"
            setOnClickListener {
                MaterialAlertDialogBuilder(ctx).setTitle("Clear the log?")
                    .setMessage("Rules and what the app learned are kept.")
                    .setPositiveButton("Clear") { _, _ -> Repo.clearLog() }
                    .setNegativeButton("Cancel", null).show()
            }
        })
        header.addView(row)
        header.addView(TextView(ctx).apply {
            text = "Tap a notification to block similar ones, allow them, or teach the app 👍/👎."
            setTextAppearance(com.google.android.material.R.style.TextAppearance_Material3_BodySmall)
        })
        view.findViewById<RecyclerView>(R.id.list).apply { layoutManager = LinearLayoutManager(ctx); adapter = this@LogFragment.adapter }
    }

    override fun render() {
        val items = Repo.logSnapshot().filter { filter == 0 || (filter == 1 && it.blocked) || (filter == 2 && !it.blocked) }
        adapter.items = items
        view?.findViewById<TextView>(R.id.empty)?.apply {
            text = if (FilterService.isEnabled(requireContext())) "Nothing yet. New notifications will appear here."
            else "Allow notification access on the Home tab first."
            visibility = if (items.isEmpty()) View.VISIBLE else View.GONE
        }
    }
}
