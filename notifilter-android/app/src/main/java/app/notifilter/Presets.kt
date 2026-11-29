package app.notifilter

import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.drawable.Drawable

data class AppItem(val pkg: String, val label: String, val system: Boolean, val launchable: Boolean)

/** Scans installed apps (needs QUERY_ALL_PACKAGES, declared in the manifest). */
object AppsCache {
    @Volatile private var apps: List<AppItem> = emptyList()
    private val labels = HashMap<String, String>()
    private val icons = HashMap<String, Drawable?>()

    fun all(ctx: Context, force: Boolean = false): List<AppItem> {
        if (apps.isNotEmpty() && !force) return apps
        val pm = ctx.packageManager
        val launchable = pm.queryIntentActivities(
            Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0
        ).map { it.activityInfo.packageName }.toSet()
        val list = pm.getInstalledApplications(PackageManager.GET_META_DATA).map { ai ->
            val label = runCatching { pm.getApplicationLabel(ai).toString() }.getOrDefault(ai.packageName)
            val sys = (ai.flags and ApplicationInfo.FLAG_SYSTEM) != 0 && (ai.flags and ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) == 0
            AppItem(ai.packageName, label, sys, ai.packageName in launchable)
        }.sortedBy { it.label.lowercase() }
        synchronized(labels) { list.forEach { labels[it.pkg] = it.label } }
        apps = list
        return list
    }

    fun label(ctx: Context, pkg: String): String {
        when (pkg) {
            ALL_APPS -> return "All apps"
            SMS_APPS -> return "SMS / Messages apps"
        }
        synchronized(labels) { labels[pkg]?.let { return it } }
        val l = runCatching {
            val pm = ctx.packageManager
            pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
        }.getOrDefault(pkg)
        synchronized(labels) { labels[pkg] = l }
        return l
    }

    fun icon(ctx: Context, pkg: String): Drawable? = synchronized(icons) {
        icons.getOrPut(pkg) { runCatching { ctx.packageManager.getApplicationIcon(pkg) }.getOrNull() }
    }

    fun isInstalled(ctx: Context, pkg: String) =
        runCatching { ctx.packageManager.getApplicationInfo(pkg, 0); true }.getOrDefault(false)
}

object Presets {
    const val TAG_PATHAO_ALLOW = "pathao-orders-online"
    const val TAG_SMS_OTP = "sms-otp-allow"
    const val TAG_SMS_OPERATOR = "sms-operator-senders"
    const val TAG_SMS_PACKS = "sms-pack-offers"
    const val TAG_CRYPTO = "crypto-price-alerts"

    /** Bump when adding presets so existing installs get them on update. */
    const val PRESET_VERSION = 2

    /** Presets added after v1, applied once on upgrade. */
    fun applyUpgrades(fromVersion: Int) {
        if (fromVersion < 2 && !Repo.hasPreset(TAG_CRYPTO)) Repo.upsertRule(cryptoRule())
    }

    fun cryptoRule() = Rule(
        name = "Crypto / trading price alerts (all apps)",
        packages = mutableListOf(ALL_APPS),
        action = RuleAction.BLOCK,
        keywords = mutableListOf(
            // "BTC falls below 59000", "BTC price plunge", "BTC/USD: -1.24% move expected"
            "re:\\b(btc|bitcoin|eth|ethereum|crypto|usdt|bnb|sol|solana|xrp|doge|dogecoin|altcoins?|ton|ada|pepe|shib)\\b + " +
                "re:\\b(price|drops?|dropped|dropping|falls?|fell|falling|plunges?|plunged|surges?|surged|soars?|soared|jumps?|jumped|" +
                "pumps?|pumped|dumps?|dumped|crash(es|ed)?|rall(y|ies|ied)|moves?|moved|below|above|breaks?|broke|spikes?|spiked|alert)\\b",
            "re:\\b(new )?trad(e|ing) (idea|signal)s?\\b",
            "re:\\bmarket (update|analysis|outlook)\\b",
            "re:[-+−]?[0-9]+(\\.[0-9]+)?%\\s*move",
        ),
        // Keep account and security messages from exchanges/wallets.
        excludeKeywords = mutableListOf(
            "re:\\b(otp|verification|verify|password|login|log-in|sign-in|security|withdraw(al)?|deposit(ed)?|received|sent|transfer(red)?)\\b",
        ),
        presetTag = TAG_CRYPTO,
    )

    private val pathaoGuesses = listOf("com.pathao.driver", "com.pathao.drive", "com.pathao.rider", "com.pathao.partner")

    /** Finds the Pathao Drive (driver) app on this phone by package or app name. */
    fun findPathaoDrive(ctx: Context): List<String> {
        val found = AppsCache.all(ctx).filter { a ->
            val l = a.label.lowercase()
            val p = a.pkg.lowercase()
            val isPathao = l.contains("pathao") || p.contains("pathao")
            val isDriver = listOf("drive", "driver", "rider", "partner").any { l.contains(it) || p.contains(it) }
            isPathao && isDriver && p != "com.pathao.user"
        }.map { it.pkg }
        return found.ifEmpty { pathaoGuesses.filter { AppsCache.isInstalled(ctx, it) } }
    }

    fun applyAll(ctx: Context) {
        if (!Repo.hasPreset(TAG_CRYPTO)) Repo.upsertRule(cryptoRule())
        applyPathao(ctx)
        applySmsOperators()
    }

    /** Returns the packages the preset was attached to (empty = Pathao Drive not installed). */
    fun applyPathao(ctx: Context): List<String> {
        val pkgs = findPathaoDrive(ctx)
        val targets = pkgs.ifEmpty { listOf("com.pathao.driver") }
        val existing = Repo.rulesSnapshot().firstOrNull { it.presetTag == TAG_PATHAO_ALLOW }
        val rule = existing ?: pathaoRule()
        rule.packages = (rule.packages + targets).distinct().toMutableList()
        Repo.upsertRule(rule)
        for (p in targets) {
            configurePathao(Repo.appSettingsOrCreate(p))
        }
        Repo.saveApps()
        return pkgs
    }

    fun applySmsOperators() {
        smsRules().forEach { r -> if (!Repo.hasPreset(r.presetTag!!)) Repo.upsertRule(r) }
    }

    fun configurePathao(s: AppSettings) = s.apply {
        blockUnmatched = true // "Other notifications need to be skipped"
        onlineMode = OnlineMode.AUTO_OR_MANUAL
        // Driver apps keep a persistent notification while you're online.
        // Any ongoing Pathao notification = online, unless it says offline.
        if (offlineKeywords.isEmpty()) offlineKeywords = mutableListOf("offline", "অফলাইন", "go online", "অনলাইনে যান")
    }

    fun pathaoRule() = Rule(
        name = "Pathao: orders & offers (only while online)",
        action = RuleAction.ALLOW,
        condition = RuleCondition.WHEN_ONLINE,
        keywords = mutableListOf(
            // Specific phrases only: plain "trip"/"ride" also appear in "rate your last trip" etc.
            "order", "offer", "request", "new trip", "new ride", "delivery", "pickup", "pick up", "parcel",
            "passenger", "new job",
            "অর্ডার", "অফার", "রিকোয়েস্ট", "অনুরোধ", "নতুন ট্রিপ", "নতুন রাইড", "ডেলিভারি", "পিকআপ", "পার্সেল", "যাত্রী",
        ),
        presetTag = TAG_PATHAO_ALLOW,
    )

    fun smsRules(): List<Rule> = listOf(
            Rule(
                name = "Keep OTP & security codes",
                packages = mutableListOf(SMS_APPS),
                action = RuleAction.ALLOW,
                keywords = mutableListOf(
                    "re:\\b(otp|one[- ]?time|verification|passcode|security code)\\b",
                    "re:\\bcode\\s*(is|:)",
                    "re:\\bpin\\b",
                    "ওটিপি", "যাচাই", "ভেরিফিকেশন",
                ),
                presetTag = TAG_SMS_OTP,
            ),
            Rule(
                name = "Mobile operator promos (GP, Robi, Banglalink, Airtel, Teletalk)",
                packages = mutableListOf(SMS_APPS),
                action = RuleAction.BLOCK,
                senders = mutableListOf(
                    "GP", "Grameenphone*", "MyGP*", "GP*Offer*", "GPOffer", "GP Star", "GP-Info", "GP Internet",
                    "Robi", "Robi*Offer*", "MyRobi*", "Robi Info", "Robi-Internet", "Robi Elite",
                    "Banglalink*", "BL", "BL*Offer*", "MyBL*", "BL Info", "BLink",
                    "Airtel", "AirtelBD", "Airtel*Offer*", "MyAirtel*", "Airtel Info",
                    "Teletalk*", "MyTeletalk*",
                ),
                // Keep confirmations that you actually did something (e.g. your own recharge).
                excludeKeywords = mutableListOf("successful", "successfully", "সফল"),
                presetTag = TAG_SMS_OPERATOR,
            ),
            Rule(
                name = "Internet/minute pack offers from any sender",
                packages = mutableListOf(SMS_APPS),
                action = RuleAction.BLOCK,
                keywords = mutableListOf(
                    // "30GB ... 299Tk", "৫০ মিনিট ... ৯৯ টাকা"
                    "re:[0-9০-৯]+\\s*(gb|mb|mins?|minutes?|জিবি|এমবি|মিনিট) + re:(tk\\b|৳|taka|টাকা)",
                    "re:dial\\s*\\*[0-9]{2,}",
                    "re:\\*[0-9]{3,}[*#]",
                    "ডায়াল করুন",
                ),
                presetTag = TAG_SMS_PACKS,
            ),
    )
}
