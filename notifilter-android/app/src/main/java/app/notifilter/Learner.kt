package app.notifilter

import android.content.Context
import android.provider.Telephony
import org.json.JSONObject
import kotlin.math.exp
import kotlin.math.ln

/**
 * Per-app naive Bayes filter trained by your 👍 (wanted) / 👎 (unwanted) feedback in the log.
 * It only starts acting once an app has at least 3 unwanted and 2 wanted examples.
 */
object Learner {
    class Model(
        var spamDocs: Int = 0,
        var hamDocs: Int = 0,
        val spam: HashMap<String, Int> = HashMap(),
        val ham: HashMap<String, Int> = HashMap(),
    )

    private val models = HashMap<String, Model>()
    const val MIN_UNWANTED = 3
    const val MIN_WANTED = 2
    /** Called after the model changes (Repo persists it). */
    var onChange: () -> Unit = {}

    @Synchronized
    fun train(pkg: String, text: String, unwanted: Boolean) {
        val m = models.getOrPut(pkg) { Model() }
        val toks = Matcher.tokens(text).toSet()
        if (unwanted) { m.spamDocs++; toks.forEach { m.spam[it] = (m.spam[it] ?: 0) + 1 } }
        else { m.hamDocs++; toks.forEach { m.ham[it] = (m.ham[it] ?: 0) + 1 } }
        onChange()
    }

    @Synchronized
    fun stats(pkg: String): Pair<Int, Int> = models[pkg]?.let { it.spamDocs to it.hamDocs } ?: (0 to 0)

    @Synchronized
    fun reset(pkg: String) { models.remove(pkg); onChange() }

    @Synchronized
    fun hamCount(pkg: String, token: String): Int = models[pkg]?.ham?.get(token) ?: 0

    @Synchronized
    fun unwantedProbability(pkg: String, text: String): Double? {
        val m = models[pkg] ?: return null
        if (m.spamDocs < MIN_UNWANTED || m.hamDocs < MIN_WANTED) return null
        val toks = Matcher.tokens(text).toSet()
        if (toks.isEmpty()) return null
        // Bernoulli naive Bayes with Laplace smoothing over tokens seen in this notification.
        var ls = ln((m.spamDocs + 1.0) / (m.spamDocs + m.hamDocs + 2.0))
        var lh = ln((m.hamDocs + 1.0) / (m.spamDocs + m.hamDocs + 2.0))
        var known = 0
        for (t in toks) {
            val s = m.spam[t] ?: 0
            val h = m.ham[t] ?: 0
            if (s == 0 && h == 0) continue
            known++
            ls += ln((s + 1.0) / (m.spamDocs + 2.0))
            lh += ln((h + 1.0) / (m.hamDocs + 2.0))
        }
        if (known == 0) return null
        return 1.0 / (1.0 + exp(lh - ls))
    }

    @Synchronized
    fun toJson(): JSONObject = JSONObject().apply {
        models.forEach { (pkg, m) ->
            put(pkg, JSONObject().apply {
                put("s", m.spamDocs); put("h", m.hamDocs)
                put("st", JSONObject(m.spam as Map<*, *>)); put("ht", JSONObject(m.ham as Map<*, *>))
            })
        }
    }

    @Synchronized
    fun load(o: JSONObject) {
        models.clear()
        o.keys().forEach { pkg ->
            val j = o.optJSONObject(pkg) ?: return@forEach
            val m = Model(j.optInt("s"), j.optInt("h"))
            j.optJSONObject("st")?.let { st -> st.keys().forEach { m.spam[it] = st.optInt(it) } }
            j.optJSONObject("ht")?.let { ht -> ht.keys().forEach { m.ham[it] = ht.optInt(it) } }
            models[pkg] = m
        }
    }
}

object SmsApps {
    private val known = setOf(
        "com.google.android.apps.messaging",
        "com.samsung.android.messaging",
        "com.android.mms",
        "com.android.messaging",
        "com.motorola.messaging",
        "com.oneplus.mms",
        "com.coloros.mms",
        "com.oplus.message",
        "com.miui.mms",
        "com.xiaomi.mms",
        "com.huawei.message",
        "com.hihonor.mms",
        "com.transsion.message",
        "com.sonyericsson.conversations",
        "com.textra",
        "com.truecaller",
    )
    @Volatile private var defaultPkg: String? = null

    fun refresh(ctx: Context) {
        defaultPkg = runCatching { Telephony.Sms.getDefaultSmsPackage(ctx) }.getOrNull()
    }

    fun isSmsApp(pkg: String) = pkg == defaultPkg || pkg in known
}
