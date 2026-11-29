package app.notifilter

import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

enum class RuleAction { BLOCK, ALLOW }

/** When a rule is active, based on the "online" state of the app the notification came from. */
enum class RuleCondition { ALWAYS, WHEN_ONLINE, WHEN_OFFLINE }

/** How we decide an app (e.g. Pathao Drive) is "online". */
enum class OnlineMode { AUTO, MANUAL, AUTO_OR_MANUAL }

/** Special package targets. */
const val ALL_APPS = "*"
const val SMS_APPS = "@sms"

internal fun JSONArray?.toStringList(): MutableList<String> {
    val out = mutableListOf<String>()
    if (this == null) return out
    for (i in 0 until length()) out.add(optString(i))
    return out
}

internal fun List<String>.toJsonArray(): JSONArray = JSONArray().also { a -> forEach { a.put(it) } }

/**
 * A filter rule.
 *
 * A rule matches a notification when ALL of the non-empty lists match:
 *  - [senders]: any pattern matches the sender / title (SMS sender ID, chat name...)
 *  - [channels]: the notification channel id is in the list
 *  - [keywords]: any line matches the text ("a + b" = both words, "re:..." = regex)
 * and none of [excludeKeywords] match. A rule with all lists empty matches everything
 * from its apps.
 */
class Rule(
    var id: String = UUID.randomUUID().toString(),
    var name: String = "",
    var enabled: Boolean = true,
    var packages: MutableList<String> = mutableListOf(),
    var action: RuleAction = RuleAction.BLOCK,
    var condition: RuleCondition = RuleCondition.ALWAYS,
    var keywords: MutableList<String> = mutableListOf(),
    var senders: MutableList<String> = mutableListOf(),
    var channels: MutableList<String> = mutableListOf(),
    var excludeKeywords: MutableList<String> = mutableListOf(),
    var hits: Int = 0,
    var presetTag: String? = null,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("name", name)
        put("enabled", enabled)
        put("packages", packages.toJsonArray())
        put("action", action.name)
        put("condition", condition.name)
        put("keywords", keywords.toJsonArray())
        put("senders", senders.toJsonArray())
        put("channels", channels.toJsonArray())
        put("excludeKeywords", excludeKeywords.toJsonArray())
        put("hits", hits)
        presetTag?.let { put("presetTag", it) }
    }

    companion object {
        fun fromJson(o: JSONObject) = Rule(
            id = o.optString("id").ifBlank { UUID.randomUUID().toString() },
            name = o.optString("name"),
            enabled = o.optBoolean("enabled", true),
            packages = o.optJSONArray("packages").toStringList(),
            action = runCatching { RuleAction.valueOf(o.optString("action")) }.getOrDefault(RuleAction.BLOCK),
            condition = runCatching { RuleCondition.valueOf(o.optString("condition")) }.getOrDefault(RuleCondition.ALWAYS),
            keywords = o.optJSONArray("keywords").toStringList(),
            senders = o.optJSONArray("senders").toStringList(),
            channels = o.optJSONArray("channels").toStringList(),
            excludeKeywords = o.optJSONArray("excludeKeywords").toStringList(),
            hits = o.optInt("hits", 0),
            presetTag = o.optString("presetTag").ifBlank { null },
        )
    }
}

/** Per-app behaviour. */
class AppSettings(
    var pkg: String,
    /** Block every notification from this app that no ALLOW rule lets through. */
    var blockUnmatched: Boolean = false,
    var useLearning: Boolean = true,
    var onlineMode: OnlineMode = OnlineMode.AUTO_OR_MANUAL,
    /** Ongoing notification text that means "online". Empty = any ongoing notification. */
    var onlineKeywords: MutableList<String> = mutableListOf(),
    /** Ongoing notification text that means "offline" (wins over online keywords). */
    var offlineKeywords: MutableList<String> = mutableListOf(),
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("pkg", pkg)
        put("blockUnmatched", blockUnmatched)
        put("useLearning", useLearning)
        put("onlineMode", onlineMode.name)
        put("onlineKeywords", onlineKeywords.toJsonArray())
        put("offlineKeywords", offlineKeywords.toJsonArray())
    }

    companion object {
        fun fromJson(o: JSONObject) = AppSettings(
            pkg = o.optString("pkg"),
            blockUnmatched = o.optBoolean("blockUnmatched", false),
            useLearning = o.optBoolean("useLearning", true),
            onlineMode = runCatching { OnlineMode.valueOf(o.optString("onlineMode")) }.getOrDefault(OnlineMode.AUTO_OR_MANUAL),
            onlineKeywords = o.optJSONArray("onlineKeywords").toStringList(),
            offlineKeywords = o.optJSONArray("offlineKeywords").toStringList(),
        )
    }
}

class LogEntry(
    val id: Long,
    val time: Long,
    val pkg: String,
    val title: String,
    val text: String,
    val sender: String,
    val channel: String,
    val blocked: Boolean,
    val reason: String,
    val ruleId: String?,
    val key: String,
    var feedback: Int = 0, // 1 = user said wanted, -1 = unwanted
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id); put("time", time); put("pkg", pkg); put("title", title); put("text", text)
        put("sender", sender); put("channel", channel); put("blocked", blocked); put("reason", reason)
        ruleId?.let { put("ruleId", it) }
        put("key", key); put("feedback", feedback)
    }

    companion object {
        fun fromJson(o: JSONObject) = LogEntry(
            id = o.optLong("id"), time = o.optLong("time"), pkg = o.optString("pkg"),
            title = o.optString("title"), text = o.optString("text"), sender = o.optString("sender"),
            channel = o.optString("channel"), blocked = o.optBoolean("blocked"),
            reason = o.optString("reason"), ruleId = o.optString("ruleId").ifBlank { null },
            key = o.optString("key"), feedback = o.optInt("feedback", 0),
        )
    }
}
