package app.notifilter

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.LayoutInflater
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.RadioGroup
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.appbar.MaterialToolbar
import com.google.android.material.button.MaterialButton
import com.google.android.material.materialswitch.MaterialSwitch
import com.google.android.material.textfield.TextInputEditText

class AppDetailActivity : AppCompatActivity() {
    companion object {
        fun open(ctx: Context, pkg: String) = Intent(ctx, AppDetailActivity::class.java).putExtra("pkg", pkg)
    }

    private lateinit var pkg: String
    private val listener: () -> Unit = { renderDynamic() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_app_detail)
        setupEdgeToEdge(findViewById(R.id.root))
        pkg = intent.getStringExtra("pkg") ?: return finish()
        val label = AppsCache.label(this, pkg)
        findViewById<MaterialToolbar>(R.id.toolbar).apply {
            title = "$label filters"
            setNavigationIcon(androidx.appcompat.R.drawable.abc_ic_ab_back_material)
            setNavigationOnClickListener { finish() }
        }
        findViewById<ImageView>(R.id.icon).setImageDrawable(AppsCache.icon(this, pkg))
        findViewById<TextView>(R.id.label).text = label
        findViewById<TextView>(R.id.pkg).text = pkg + if (SmsApps.isSmsApp(pkg)) "  ·  SMS app" else ""

        val s = Repo.appSettings(pkg) ?: AppSettings(pkg)
        findViewById<MaterialSwitch>(R.id.sw_block_unmatched).isChecked = s.blockUnmatched
        findViewById<MaterialSwitch>(R.id.sw_learning).isChecked = s.useLearning
        findViewById<RadioGroup>(R.id.rg_online_mode).check(
            when (s.onlineMode) {
                OnlineMode.AUTO -> R.id.rb_auto
                OnlineMode.MANUAL -> R.id.rb_manual
                OnlineMode.AUTO_OR_MANUAL -> R.id.rb_auto_or_manual
            }
        )
        findViewById<TextInputEditText>(R.id.et_online_kw).setText(s.onlineKeywords.joinToString("\n"))
        findViewById<TextInputEditText>(R.id.et_offline_kw).setText(s.offlineKeywords.joinToString("\n"))

        findViewById<MaterialButton>(R.id.btn_reset_learning).setOnClickListener {
            Learner.reset(pkg); renderDynamic(); toast("Forgot what $label learned")
        }
        findViewById<MaterialButton>(R.id.btn_add_block).setOnClickListener {
            startActivity(RuleEditActivity.create(this, pkg, RuleAction.BLOCK))
        }
        findViewById<MaterialButton>(R.id.btn_add_allow).setOnClickListener {
            startActivity(RuleEditActivity.create(this, pkg, RuleAction.ALLOW))
        }
    }

    override fun onStart() { super.onStart(); Repo.addListener(listener); renderDynamic() }
    override fun onStop() { super.onStop(); Repo.removeListener(listener) }

    override fun onPause() {
        super.onPause()
        save()
    }

    private fun save() {
        val blockUnmatched = findViewById<MaterialSwitch>(R.id.sw_block_unmatched).isChecked
        val learning = findViewById<MaterialSwitch>(R.id.sw_learning).isChecked
        val mode = when (findViewById<RadioGroup>(R.id.rg_online_mode).checkedRadioButtonId) {
            R.id.rb_auto -> OnlineMode.AUTO
            R.id.rb_manual -> OnlineMode.MANUAL
            else -> OnlineMode.AUTO_OR_MANUAL
        }
        val onKw = findViewById<TextInputEditText>(R.id.et_online_kw).text.toString().lines2list()
        val offKw = findViewById<TextInputEditText>(R.id.et_offline_kw).text.toString().lines2list()
        val existing = Repo.appSettings(pkg)
        val isDefault = !blockUnmatched && learning && mode == OnlineMode.AUTO_OR_MANUAL && onKw.isEmpty() && offKw.isEmpty()
        if (existing == null && isDefault) return
        Repo.appSettingsOrCreate(pkg).apply {
            this.blockUnmatched = blockUnmatched
            useLearning = learning
            onlineMode = mode
            onlineKeywords = onKw
            offlineKeywords = offKw
        }
        Repo.saveApps()
    }

    private fun renderDynamic() {
        val (bad, good) = Learner.stats(pkg)
        findViewById<TextView>(R.id.learn_stats).text =
            if (bad >= Learner.MIN_UNWANTED && good >= Learner.MIN_WANTED) "Learned from $bad 👎 and $good 👍 — active"
            else "Learned from $bad 👎 and $good 👍 — needs ${Learner.MIN_UNWANTED}+ 👎 and ${Learner.MIN_WANTED}+ 👍 to start"

        val auto = Repo.isAutoOnline(pkg)
        val online = Repo.isOnline(pkg)
        findViewById<TextView>(R.id.online_status).text =
            "Now: ${if (online) "ONLINE" else "offline"}" + when {
                auto -> " (detected from its ongoing notification)"
                online -> " (manual “I'm online” switch)"
                else -> ""
            }
        findViewById<TextView>(R.id.last_ongoing).text = Repo.lastOngoing[pkg]?.let { "Last ongoing notification seen: “$it”" }
            ?: "No ongoing notification seen from this app yet. Go online in the app and come back to see what it shows."

        val rulesBox = findViewById<LinearLayout>(R.id.rules)
        rulesBox.removeAllViews()
        val inflater = LayoutInflater.from(this)
        val rules = Repo.rulesSnapshot().filter { r -> r.packages.contains(pkg) || (r.packages.contains(SMS_APPS) && SmsApps.isSmsApp(pkg)) || r.packages.contains(ALL_APPS) }
        if (rules.isEmpty()) rulesBox.addView(TextView(this).apply {
            text = "No rules yet."
            setTextAppearance(com.google.android.material.R.style.TextAppearance_Material3_BodyMedium)
        })
        rules.forEach { r ->
            val row = inflater.inflate(R.layout.item_rule, rulesBox, false)
            bindRuleRow(row, r, showApps = r.packages != listOf(pkg))
            rulesBox.addView(row)
        }

        val recent = findViewById<LinearLayout>(R.id.recent)
        recent.removeAllViews()
        val entries = Repo.logSnapshot().filter { it.pkg == pkg }.take(20)
        if (entries.isEmpty()) recent.addView(TextView(this).apply {
            text = "No notifications from this app yet."
            setTextAppearance(com.google.android.material.R.style.TextAppearance_Material3_BodyMedium)
        })
        entries.forEach { e ->
            val row = inflater.inflate(R.layout.item_log, recent, false)
            bindLogRow(row, e)
            row.setOnClickListener { LogActions.show(this, e) }
            recent.addView(row)
        }
    }
}
