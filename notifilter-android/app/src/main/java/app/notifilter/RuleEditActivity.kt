package app.notifilter

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.widget.RadioGroup
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.appbar.MaterialToolbar
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.textfield.TextInputEditText

class RuleEditActivity : AppCompatActivity() {
    companion object {
        fun edit(ctx: Context, id: String) = Intent(ctx, RuleEditActivity::class.java).putExtra("ruleId", id)

        fun create(ctx: Context, pkg: String?, action: RuleAction) = Intent(ctx, RuleEditActivity::class.java)
            .putExtra("pkg", pkg).putExtra("action", action.name)

        /** "Block/allow notifications like this" from the log. */
        fun prefill(ctx: Context, e: LogEntry, action: RuleAction): Intent {
            val kw = Matcher.suggestKeywords("${e.title} ${e.text}", e.pkg)
            val label = AppsCache.label(ctx, e.pkg)
            // In an app where alerts are only allowed while online, new allow rules default to that too.
            val onlineApp = action == RuleAction.ALLOW && Repo.rulesSnapshot().any {
                it.condition == RuleCondition.WHEN_ONLINE && it.packages.contains(e.pkg)
            }
            return create(ctx, e.pkg, action)
                .putExtra("name", "$label: ${if (action == RuleAction.BLOCK) "block" else "allow"} “${kw.ifBlank { e.title }.take(40)}”")
                .putExtra("keywords", kw)
                .putExtra("testSender", e.sender.ifBlank { e.title })
                .putExtra("testText", listOf(e.title, e.text).filter { it.isNotBlank() }.joinToString("\n"))
                .putExtra("condition", if (onlineApp) RuleCondition.WHEN_ONLINE.name else RuleCondition.ALWAYS.name)
        }
    }

    private lateinit var rule: Rule
    private var isNew = true
    private val pkgs = linkedSetOf<String>()

    private fun et(id: Int) = findViewById<TextInputEditText>(id)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_rule_edit)
        setupEdgeToEdge(findViewById(R.id.root))

        val existing = intent.getStringExtra("ruleId")?.let { Repo.rule(it) }
        isNew = existing == null
        rule = existing ?: Rule(
            name = intent.getStringExtra("name").orEmpty(),
            packages = listOfNotNull(intent.getStringExtra("pkg")).toMutableList(),
            action = runCatching { RuleAction.valueOf(intent.getStringExtra("action")!!) }.getOrDefault(RuleAction.BLOCK),
            condition = runCatching { RuleCondition.valueOf(intent.getStringExtra("condition")!!) }.getOrDefault(RuleCondition.ALWAYS),
            keywords = intent.getStringExtra("keywords").orEmpty().lines2list(),
        )
        pkgs.addAll(rule.packages)

        findViewById<MaterialToolbar>(R.id.toolbar).apply {
            title = if (isNew) "New rule" else "Edit rule"
            setNavigationIcon(androidx.appcompat.R.drawable.abc_ic_ab_back_material)
            setNavigationOnClickListener { finish() }
            inflateMenu(R.menu.rule_edit)
            menu.findItem(R.id.action_delete).isVisible = !isNew
            setOnMenuItemClickListener {
                when (it.itemId) {
                    R.id.action_save -> save()
                    R.id.action_delete -> confirmDelete()
                }
                true
            }
        }

        et(R.id.et_name).setText(rule.name)
        findViewById<MaterialButtonToggleGroup>(R.id.tg_action).check(if (rule.action == RuleAction.BLOCK) R.id.btn_block else R.id.btn_allow)
        findViewById<RadioGroup>(R.id.rg_condition).check(
            when (rule.condition) {
                RuleCondition.ALWAYS -> R.id.rb_always
                RuleCondition.WHEN_ONLINE -> R.id.rb_online
                RuleCondition.WHEN_OFFLINE -> R.id.rb_offline
            }
        )
        et(R.id.et_senders).setText(rule.senders.joinToString("\n"))
        et(R.id.et_keywords).setText(rule.keywords.joinToString("\n"))
        et(R.id.et_exclude).setText(rule.excludeKeywords.joinToString("\n"))
        et(R.id.et_channels).setText(rule.channels.joinToString("\n"))
        et(R.id.et_test_sender).setText(intent.getStringExtra("testSender").orEmpty())
        et(R.id.et_test_text).setText(intent.getStringExtra("testText").orEmpty())
        renderApps()

        findViewById<MaterialButton>(R.id.btn_pick_apps).setOnClickListener { pickApps() }
        findViewById<MaterialButton>(R.id.btn_test).setOnClickListener { test() }
    }

    private fun renderApps() {
        findViewById<TextView>(R.id.apps_summary).text = appsSummary(this, pkgs.toList())
    }

    private fun pickApps() {
        val all = AppsCache.all(this)
        val seen = Repo.logSnapshot().map { it.pkg }.toSet()
        val options = (listOf(ALL_APPS, SMS_APPS) + pkgs +
            all.filter { it.launchable || it.pkg in seen || SmsApps.isSmsApp(it.pkg) }.map { it.pkg }).distinct()
        val labels = options.map { p -> if (p == ALL_APPS || p == SMS_APPS) AppsCache.label(this, p) else "${AppsCache.label(this, p)}" }
        val checked = BooleanArray(options.size) { options[it] in pkgs }
        MaterialAlertDialogBuilder(this)
            .setTitle("Apply to")
            .setMultiChoiceItems(labels.toTypedArray(), checked) { _, i, on -> checked[i] = on }
            .setPositiveButton("OK") { _, _ ->
                pkgs.clear()
                options.forEachIndexed { i, p -> if (checked[i]) pkgs.add(p) }
                renderApps()
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun readForm(): Rule = Rule(
        id = rule.id,
        name = et(R.id.et_name).text.toString().trim(),
        enabled = rule.enabled,
        packages = pkgs.toMutableList(),
        action = if (findViewById<MaterialButtonToggleGroup>(R.id.tg_action).checkedButtonId == R.id.btn_allow) RuleAction.ALLOW else RuleAction.BLOCK,
        condition = when (findViewById<RadioGroup>(R.id.rg_condition).checkedRadioButtonId) {
            R.id.rb_online -> RuleCondition.WHEN_ONLINE
            R.id.rb_offline -> RuleCondition.WHEN_OFFLINE
            else -> RuleCondition.ALWAYS
        },
        keywords = et(R.id.et_keywords).text.toString().lines2list(),
        senders = et(R.id.et_senders).text.toString().lines2list(),
        channels = et(R.id.et_channels).text.toString().lines2list(),
        excludeKeywords = et(R.id.et_exclude).text.toString().lines2list(),
        hits = rule.hits,
        presetTag = rule.presetTag,
    )

    private fun test() {
        val r = readForm()
        val sender = et(R.id.et_test_sender).text.toString().trim()
        val text = et(R.id.et_test_text).text.toString()
        val hay = if (sender.isNotBlank() && !text.contains(sender)) "$sender\n$text" else text
        val ok = Engine.contentMatches(r, listOfNotNull(sender.ifBlank { null }), "", hay)
        findViewById<TextView>(R.id.test_result).apply {
            if (ok) {
                this.text = if (r.action == RuleAction.BLOCK) "✔ Matches — would be BLOCKED" else "✔ Matches — would be SHOWN"
                setTextColor(getColor(if (r.action == RuleAction.BLOCK) R.color.blocked else R.color.allowed))
            } else {
                this.text = "✘ Doesn't match this rule"
                setTextColor(getColor(R.color.muted))
            }
        }
    }

    private fun save() {
        val r = readForm()
        if (r.packages.isEmpty()) { toast("Choose at least one app"); return }
        if (r.name.isBlank()) {
            r.name = (if (r.action == RuleAction.BLOCK) "Block " else "Allow ") + (r.keywords.firstOrNull() ?: r.senders.firstOrNull() ?: appsSummary(this, r.packages))
        }
        Repo.upsertRule(r)
        // A rule that only lets things through needs the app to block the rest.
        if (r.action == RuleAction.ALLOW && isNew && r.packages.size == 1 && r.packages[0] != ALL_APPS && r.packages[0] != SMS_APPS &&
            Repo.appSettings(r.packages[0])?.blockUnmatched != true
        ) {
            val p = r.packages[0]
            MaterialAlertDialogBuilder(this)
                .setTitle("Block everything else from ${AppsCache.label(this, p)}?")
                .setMessage("Allow rules matter most when the app blocks whatever they don't allow.")
                .setPositiveButton("Yes, block the rest") { _, _ ->
                    Repo.appSettingsOrCreate(p).blockUnmatched = true; Repo.saveApps(); finish()
                }
                .setNegativeButton("No") { _, _ -> finish() }
                .show()
            return
        }
        toast("Saved")
        finish()
    }

    private fun confirmDelete() {
        MaterialAlertDialogBuilder(this)
            .setTitle("Delete this rule?")
            .setPositiveButton("Delete") { _, _ -> Repo.deleteRule(rule.id); finish() }
            .setNegativeButton("Cancel", null)
            .show()
    }
}
