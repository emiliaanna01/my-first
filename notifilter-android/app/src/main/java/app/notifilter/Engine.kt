package app.notifilter

import android.app.Notification
import android.app.PendingIntent
import android.os.Build
import android.os.Bundle
import android.os.Parcelable
import android.service.notification.StatusBarNotification

/** Everything we read out of a posted notification. */
class NotiInfo(
    val pkg: String,
    val key: String,
    val title: String,
    val body: String,
    val senders: List<String>,
    val channel: String,
    val ongoing: Boolean,
    val groupSummary: Boolean,
    val contentIntent: PendingIntent?,
) {
    val fullText: String get() = if (title.isBlank()) body else "$title\n$body"
    val mainSender: String get() = senders.firstOrNull().orEmpty()

    companion object {
        @Suppress("DEPRECATION")
        fun from(sbn: StatusBarNotification): NotiInfo {
            val n = sbn.notification
            val e = n.extras ?: Bundle()
            fun cs(k: String) = e.getCharSequence(k)?.toString()?.trim().orEmpty()

            val title = cs(Notification.EXTRA_TITLE).ifBlank { cs(Notification.EXTRA_TITLE_BIG) }
            val parts = LinkedHashSet<String>()
            val senders = LinkedHashSet<String>()

            cs(Notification.EXTRA_BIG_TEXT).takeIf { it.isNotBlank() }?.let { parts.add(it) }
            cs(Notification.EXTRA_TEXT).takeIf { it.isNotBlank() }?.let { t ->
                if (parts.none { it.contains(t) }) parts.add(t)
            }
            e.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)?.forEach { l ->
                l?.toString()?.trim()?.takeIf { it.isNotBlank() }?.let { parts.add(it) }
            }
            // MessagingStyle (Google Messages, Samsung Messages, chat apps)
            val msgs: Array<Parcelable>? = runCatching { e.getParcelableArray(Notification.EXTRA_MESSAGES) }.getOrNull()
            msgs?.forEach { p ->
                val b = p as? Bundle ?: return@forEach
                b.getCharSequence("text")?.toString()?.trim()?.takeIf { it.isNotBlank() }?.let { parts.add(it) }
                b.getCharSequence("sender")?.toString()?.trim()?.takeIf { it.isNotBlank() }?.let { senders.add(it) }
                if (Build.VERSION.SDK_INT >= 28) {
                    runCatching { (b.getParcelable<android.app.Person>("sender_person"))?.name?.toString() }
                        .getOrNull()?.trim()?.takeIf { it.isNotBlank() }?.let { senders.add(it) }
                }
            }
            cs(Notification.EXTRA_SUB_TEXT).takeIf { it.isNotBlank() }?.let { parts.add(it) }
            cs(Notification.EXTRA_SUMMARY_TEXT).takeIf { it.isNotBlank() }?.let { parts.add(it) }

            // Title is the sender for SMS apps; conversation title for group chats.
            val conv = cs(Notification.EXTRA_CONVERSATION_TITLE)
            val ordered = LinkedHashSet<String>()
            if (title.isNotBlank()) ordered.add(title)
            if (conv.isNotBlank()) ordered.add(conv)
            ordered.addAll(senders)

            val flags = n.flags
            val ongoing = sbn.isOngoing ||
                (flags and Notification.FLAG_FOREGROUND_SERVICE) != 0 ||
                (flags and Notification.FLAG_ONGOING_EVENT) != 0
            return NotiInfo(
                pkg = sbn.packageName,
                key = sbn.key,
                title = title,
                body = parts.joinToString("\n"),
                senders = ordered.toList(),
                channel = n.channelId.orEmpty(),
                ongoing = ongoing,
                groupSummary = (flags and Notification.FLAG_GROUP_SUMMARY) != 0,
                contentIntent = n.contentIntent,
            )
        }
    }
}

object Matcher {
    private val regexCache = HashMap<String, Regex?>()
    private val nonAlnum = Regex("[^\\p{L}\\p{M}\\p{N}]+")

    @Synchronized
    fun regex(src: String): Regex? = regexCache.getOrPut(src) {
        runCatching { Regex(src, setOf(RegexOption.IGNORE_CASE)) }.getOrNull()
    }

    /** One keyword line. "a + b" means both parts must appear; "re:..." is a regex. */
    fun keywordMatches(line: String, hayLower: String, hayRaw: String): Boolean {
        val l = line.trim()
        if (l.isEmpty()) return false
        val parts = l.split(" + ").map { it.trim() }.filter { it.isNotEmpty() }
        if (parts.isEmpty()) return false
        return parts.all { p ->
            if (p.startsWith("re:")) regex(p.removePrefix("re:"))?.containsMatchIn(hayRaw) == true
            else hayLower.contains(p.lowercase())
        }
    }

    fun anyKeyword(lines: List<String>, hayRaw: String): String? {
        val lower = hayRaw.lowercase()
        return lines.firstOrNull { keywordMatches(it, lower, hayRaw) }
    }

    fun normSender(s: String) = s.lowercase().replace(nonAlnum, "")

    /** Sender patterns: exact (ignoring case/spaces/punctuation), "*" wildcards, or "re:" regex. */
    fun senderMatches(pattern: String, sender: String): Boolean {
        val p = pattern.trim()
        if (p.isEmpty() || sender.isBlank()) return false
        if (p.startsWith("re:")) return regex(p.removePrefix("re:"))?.containsMatchIn(sender) == true
        val s = normSender(sender)
        if (p.contains('*')) {
            val rx = p.lowercase().split('*').joinToString(".*") { Regex.escape(normSender(it)) }
            return regex("^$rx$")?.matches(s) == true
        }
        val np = normSender(p)
        if (np.isEmpty()) return false
        if (np == s) return true
        // phone numbers: +8801711... vs 01711...
        if (np.all { it.isDigit() } && s.all { it.isDigit() } && minOf(np.length, s.length) >= 6) {
            return np.endsWith(s) || s.endsWith(np)
        }
        return false
    }

    private val stop = setOf(
        "the", "and", "for", "you", "your", "with", "this", "that", "are", "from", "now", "has", "have",
        "will", "can", "get", "our", "all", "new", "was", "not", "but", "out", "just", "here", "more",
        "আপনার", "এবং", "জন্য", "করুন", "থেকে", "আপনি", "একটি", "হবে", "এই",
    )

    fun tokens(text: String): List<String> = text.lowercase().split(nonAlnum)
        .filter { it.length >= 2 }
        .map { t -> if (t.all { it.isDigit() }) "#num" else t }

    /** Pick 1–2 distinctive words from a notification to seed a "block similar" rule. */
    fun suggestKeywords(info: String, pkg: String): String {
        val toks = tokens(info).filter { it != "#num" && it.length >= 3 && it !in stop }.distinct()
        if (toks.isEmpty()) return ""
        val ranked = toks.sortedWith(compareBy<String> { Learner.hamCount(pkg, it) }.thenByDescending { it.length })
        return ranked.take(2).joinToString(" + ")
    }
}

data class Decision(val block: Boolean, val reason: String, val ruleId: String? = null)

object Engine {
    fun ruleAppliesToPkg(r: Rule, pkg: String): Boolean =
        r.packages.isEmpty() || r.packages.any { p ->
            p == ALL_APPS || p == pkg || (p == SMS_APPS && SmsApps.isSmsApp(pkg))
        }

    private fun conditionOk(r: Rule, online: Boolean) = when (r.condition) {
        RuleCondition.ALWAYS -> true
        RuleCondition.WHEN_ONLINE -> online
        RuleCondition.WHEN_OFFLINE -> !online
    }

    /** Content match only (ignores app and online condition). */
    fun contentMatches(r: Rule, senders: List<String>, channel: String, text: String): Boolean {
        if (r.senders.isNotEmpty() && senders.none { s -> r.senders.any { Matcher.senderMatches(it, s) } }) return false
        if (r.channels.isNotEmpty() && r.channels.none { it.trim().equals(channel, ignoreCase = true) }) return false
        if (r.keywords.isNotEmpty() && Matcher.anyKeyword(r.keywords, text) == null) return false
        if (r.excludeKeywords.isNotEmpty() && Matcher.anyKeyword(r.excludeKeywords, text) != null) return false
        return true
    }

    fun decide(info: NotiInfo): Decision =
        decideWith(info, Repo.rulesSnapshot(), Repo.appSettings(info.pkg), Repo.isOnline(info.pkg))

    /** Pure decision logic (unit-tested). */
    fun decideWith(info: NotiInfo, rules: List<Rule>, settings: AppSettings?, online: Boolean): Decision {
        val text = info.fullText
        val forApp = rules.filter { it.enabled && ruleAppliesToPkg(it, info.pkg) }
        val active = forApp.filter { conditionOk(it, online) }

        // 1. Allow rules win.
        active.firstOrNull { it.action == RuleAction.ALLOW && contentMatches(it, info.senders, info.channel, text) }
            ?.let { return Decision(false, "Allowed by “${it.name}”", it.id) }
        // 2. Block rules.
        active.firstOrNull { it.action == RuleAction.BLOCK && contentMatches(it, info.senders, info.channel, text) }
            ?.let { return Decision(true, "Blocked by “${it.name}”", it.id) }

        // 3. What the app learned from your 👍/👎 feedback.
        if (settings?.useLearning != false) {
            val p = Learner.unwantedProbability(info.pkg, text)
            if (p != null && p >= 0.9) return Decision(true, "Learned from your feedback (${(p * 100).toInt()}% unwanted)")
        }
        // 4. App default.
        if (settings?.blockUnmatched == true) {
            val wouldAllowOnline = forApp.firstOrNull {
                it.action == RuleAction.ALLOW && it.condition == RuleCondition.WHEN_ONLINE &&
                    contentMatches(it, info.senders, info.channel, text)
            }
            return if (wouldAllowOnline != null && !online)
                Decision(true, "You're offline — “${wouldAllowOnline.name}” only lets these through while online")
            else Decision(true, "Not on this app's allow list")
        }
        return Decision(false, "No rule matched")
    }
}
