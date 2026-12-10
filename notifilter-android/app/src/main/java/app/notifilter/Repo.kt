package app.notifilter

import android.content.Context
import android.content.SharedPreferences
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Calendar
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.Executors

/** In-memory state + JSON files. The service and UI live in one process and share this. */
object Repo {
    private lateinit var ctx: Context
    private lateinit var prefs: SharedPreferences
    private val io = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private val listeners = CopyOnWriteArrayList<() -> Unit>()
    @Volatile private var ready = false

    private val rules = mutableListOf<Rule>()
    private val apps = HashMap<String, AppSettings>()
    private val log = ArrayDeque<LogEntry>()
    private const val MAX_LOG = 600

    /** pkg -> keys of ongoing notifications that currently mean "online". */
    private val onlineKeys = HashMap<String, MutableSet<String>>()
    /** pkg -> latest ongoing notification text (helps you pick online keywords). */
    val lastOngoing = HashMap<String, String>()

    @Volatile var serviceConnected = false
    /** When the listener last received a notification (0 = not since app start). */
    @Volatile var lastEventAt = 0L

    fun init(c: Context) {
        if (ready) return
        synchronized(this) {
            if (ready) return
            ctx = c.applicationContext
            prefs = ctx.getSharedPreferences("settings", Context.MODE_PRIVATE)
            SmsApps.refresh(ctx)
            Learner.onChange = { saveLearning() }
            readArray("rules.json") { rules.add(Rule.fromJson(it)) }
            readArray("apps.json") { AppSettings.fromJson(it).let { s -> apps[s.pkg] = s } }
            readArray("log.json") { log.addLast(LogEntry.fromJson(it)) }
            runCatching { File(ctx.filesDir, "learn.json").takeIf { it.exists() }?.readText()?.let { Learner.load(JSONObject(it)) } }
            ready = true
        }
        if (!prefs.getBoolean("presetsApplied", false)) {
            Presets.applyAll(ctx)
            prefs.edit().putBoolean("presetsApplied", true).putInt("presetVersion", Presets.PRESET_VERSION).apply()
        } else {
            val v = prefs.getInt("presetVersion", 1)
            if (v < Presets.PRESET_VERSION) {
                Presets.applyUpgrades(v)
                prefs.edit().putInt("presetVersion", Presets.PRESET_VERSION).apply()
            }
        }
    }

    private fun readArray(name: String, each: (JSONObject) -> Unit) {
        runCatching {
            val f = File(ctx.filesDir, name)
            if (!f.exists()) return
            val a = JSONArray(f.readText())
            for (i in 0 until a.length()) a.optJSONObject(i)?.let(each)
        }
    }

    private fun write(name: String, content: String) {
        io.execute {
            runCatching {
                val tmp = File(ctx.filesDir, "$name.tmp")
                tmp.writeText(content)
                tmp.renameTo(File(ctx.filesDir, name))
            }
        }
    }

    // ---- listeners ----
    fun addListener(l: () -> Unit) { listeners.add(l) }
    fun removeListener(l: () -> Unit) { listeners.remove(l) }
    fun notifyChanged() { main.post { listeners.forEach { it() } } }

    // ---- global switches ----
    var enabled: Boolean
        get() = prefs.getBoolean("enabled", true)
        set(v) { prefs.edit().putBoolean("enabled", v).apply(); notifyChanged() }
    var skipOngoing: Boolean
        get() = prefs.getBoolean("skipOngoing", true)
        set(v) { prefs.edit().putBoolean("skipOngoing", v).apply() }
    var manualOnline: Boolean
        get() = prefs.getBoolean("manualOnline", false)
        set(v) { prefs.edit().putBoolean("manualOnline", v).apply(); notifyChanged() }

    // ---- rules ----
    @Synchronized fun rulesSnapshot(): List<Rule> = rules.toList()
    @Synchronized fun rule(id: String): Rule? = rules.firstOrNull { it.id == id }
    @Synchronized fun upsertRule(r: Rule) {
        val i = rules.indexOfFirst { it.id == r.id }
        if (i >= 0) rules[i] = r else rules.add(r)
        saveRules()
    }
    @Synchronized fun deleteRule(id: String) { rules.removeAll { it.id == id }; saveRules() }
    @Synchronized fun hasPreset(tag: String) = rules.any { it.presetTag == tag }
    @Synchronized fun countHit(id: String?) { rules.firstOrNull { it.id == id }?.let { it.hits++ } }
    @Synchronized fun saveRules() {
        write("rules.json", JSONArray().also { a -> rules.forEach { a.put(it.toJson()) } }.toString())
        notifyChanged()
    }

    // ---- per-app settings ----
    @Synchronized fun appSettings(pkg: String): AppSettings? = apps[pkg]
    @Synchronized fun appSettingsOrCreate(pkg: String): AppSettings = apps.getOrPut(pkg) { AppSettings(pkg) }
    @Synchronized fun allAppSettings(): List<AppSettings> = apps.values.toList()
    @Synchronized fun saveApps() {
        write("apps.json", JSONArray().also { a -> apps.values.forEach { a.put(it.toJson()) } }.toString())
        notifyChanged()
    }

    // ---- online state ----
    @Synchronized fun isAutoOnline(pkg: String) = onlineKeys[pkg]?.isNotEmpty() == true
    fun isOnline(pkg: String): Boolean {
        val mode = appSettings(pkg)?.onlineMode ?: OnlineMode.AUTO_OR_MANUAL
        return when (mode) {
            OnlineMode.AUTO -> isAutoOnline(pkg)
            OnlineMode.MANUAL -> manualOnline
            OnlineMode.AUTO_OR_MANUAL -> isAutoOnline(pkg) || manualOnline
        }
    }

    /** Apps that have "only while online/offline" rules — shown on the home screen. */
    fun onlineTrackedApps(): List<String> = rulesSnapshot()
        .filter { it.condition != RuleCondition.ALWAYS }
        .flatMap { it.packages }
        .filter { it != ALL_APPS && it != SMS_APPS }
        .distinct()

    /** Returns true if this app's online state changed. */
    @Synchronized fun updateOngoing(info: NotiInfo): Boolean {
        val txt = info.fullText
        if (txt.isNotBlank()) lastOngoing[info.pkg] = txt.replace('\n', ' ').take(240)
        val s = apps[info.pkg]
        val offline = s != null && Matcher.anyKeyword(s.offlineKeywords, txt) != null
        val online = !offline && (s == null || s.onlineKeywords.isEmpty() || Matcher.anyKeyword(s.onlineKeywords, txt) != null)
        val set = onlineKeys.getOrPut(info.pkg) { HashSet() }
        val before = set.isNotEmpty()
        if (online) set.add(info.key) else set.remove(info.key)
        return before != set.isNotEmpty()
    }

    @Synchronized fun removeOngoing(pkg: String, key: String): Boolean {
        val set = onlineKeys[pkg] ?: return false
        val before = set.isNotEmpty()
        set.remove(key)
        return before != set.isNotEmpty()
    }

    @Synchronized fun clearOnline() { onlineKeys.clear() }

    // ---- log ----
    private val saveLogTask = Runnable {
        val json = synchronized(this) { JSONArray().also { a -> log.forEach { a.put(it.toJson()) } }.toString() }
        write("log.json", json)
    }

    @Synchronized fun logSnapshot(): List<LogEntry> = log.toList()

    fun addLog(info: NotiInfo, d: Decision) {
        synchronized(this) {
            // Apps re-post the same notification often; don't log identical repeats.
            val now = System.currentTimeMillis()
            val dup = log.take(30).any { it.key == info.key && it.text == info.body && it.title == info.title && now - it.time < 60_000 }
            if (dup) return
            log.addFirst(
                LogEntry(
                    id = now * 1000 + (log.size % 1000), time = now, pkg = info.pkg, title = info.title,
                    text = info.body.take(1500), sender = info.mainSender, channel = info.channel,
                    blocked = d.block, reason = d.reason, ruleId = d.ruleId, key = info.key,
                )
            )
            while (log.size > MAX_LOG) log.removeLast()
            countHit(d.ruleId)
        }
        main.removeCallbacks(saveLogTask)
        main.postDelayed(saveLogTask, 1500)
        if (d.ruleId != null) {
            main.removeCallbacks(saveRulesTask); main.postDelayed(saveRulesTask, 5000)
        }
        notifyChanged()
    }

    private val saveRulesTask = Runnable { saveRules() }

    fun setFeedback(e: LogEntry, value: Int) {
        synchronized(this) { e.feedback = value }
        main.removeCallbacks(saveLogTask); main.postDelayed(saveLogTask, 500)
        notifyChanged()
    }

    fun clearLog() {
        synchronized(this) { log.clear() }
        main.post(saveLogTask)
        notifyChanged()
    }

    fun todayCounts(): Pair<Int, Int> {
        val c = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
        }.timeInMillis
        val today = logSnapshot().filter { it.time >= c }
        return today.count { it.blocked } to today.count { !it.blocked }
    }

    fun saveLearning() {
        val json = Learner.toJson().toString()
        write("learn.json", json)
    }

    // ---- import / export (lets you paste rule sets shared with you) ----
    fun exportJson(): String = JSONObject().apply {
        put("format", "notifilter-rules-v1")
        put("rules", JSONArray().also { a -> rulesSnapshot().forEach { a.put(it.toJson()) } })
        put("apps", JSONArray().also { a -> allAppSettings().forEach { a.put(it.toJson()) } })
    }.toString(2)

    /** Merges rules by id (same id = replaced). Returns number of rules imported. */
    fun importJson(text: String): Int {
        val o = JSONObject(text.trim())
        var n = 0
        o.optJSONArray("rules")?.let { a ->
            synchronized(this) {
                for (i in 0 until a.length()) {
                    val r = Rule.fromJson(a.getJSONObject(i))
                    val idx = rules.indexOfFirst { it.id == r.id }
                    if (idx >= 0) rules[idx] = r else rules.add(r)
                    n++
                }
            }
        }
        o.optJSONArray("apps")?.let { a ->
            synchronized(this) {
                for (i in 0 until a.length()) AppSettings.fromJson(a.getJSONObject(i)).let { apps[it.pkg] = it }
            }
        }
        saveRules(); saveApps()
        return n
    }
}
