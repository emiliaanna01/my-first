package app.notifilter

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class EngineTest {
    private val sms = "com.google.android.apps.messaging"
    private val pathao = "com.pathao.driver"

    private fun noti(pkg: String, title: String, body: String, channel: String = "") =
        NotiInfo(pkg, "k-$title-$body", title, body, listOf(title), channel, ongoing = false, groupSummary = false, contentIntent = null)

    private val smsRules = Presets.smsRules()
    private fun smsDecide(sender: String, text: String) = Engine.decideWith(noti(sms, sender, text), smsRules, null, online = false)

    private val pathaoRules = listOf(Presets.pathaoRule().apply { packages = mutableListOf(pathao) })
    private val pathaoSettings = Presets.configurePathao(AppSettings(pathao))
    private fun pathaoDecide(title: String, text: String, online: Boolean) =
        Engine.decideWith(noti(pathao, title, text), pathaoRules, pathaoSettings, online)

    // ---------- SMS: operator promos ----------
    @Test fun gpPromoBlocked() =
        assertTrue(smsDecide("GP", "Get 30GB internet at only 299Tk for 30 days! Dial *121*3#").block)

    @Test fun gpOfferSenderVariantsBlocked() {
        for (s in listOf("GP-Offer", "GPOFFER", "Grameenphone", "MyGP", "Robi", "Robi Offer", "Banglalink", "BL", "MyBL", "airtel", "Airtel Offer", "Teletalk"))
            assertTrue("sender $s", smsDecide(s, "Special bundle for you").block)
    }

    @Test fun banglaPackOfferFromNumberBlocked() =
        assertTrue(smsDecide("26969", "মাত্র ৯৯ টাকায় ৫০ মিনিট! অফারটি নিতে ডায়াল করুন *১২১#").block)

    @Test fun englishPackOfferFromShortcodeBlocked() =
        assertTrue(smsDecide("16303", "Enjoy 5 GB + 100 Min at Tk 149 only").block)

    @Test fun otpFromOperatorKept() {
        val d = smsDecide("GP", "Your MyGP OTP is 482913. Do not share it.")
        assertFalse(d.block)
    }

    @Test fun bankOtpKept() = assertFalse(smsDecide("bKash", "Your bKash verification code is 123456").block)

    @Test fun ownRechargeConfirmationKept() =
        assertFalse(smsDecide("GP", "Your recharge of Tk 50 was successful. Balance Tk 72.").block)

    @Test fun friendsMessageKept() = assertFalse(smsDecide("Rahim", "Ami 10 minute e ashchi").block)

    @Test fun contactNamedRobinNotTreatedAsRobi() = assertFalse(smsDecide("Robin", "See you tonight").block)

    @Test fun contactNamedBilalNotTreatedAsBL() = assertFalse(smsDecide("Bilal", "Call me back").block)

    @Test fun phoneNumberSenderNormalization() {
        assertTrue(Matcher.senderMatches("01712345678", "+8801712345678"))
        assertFalse(Matcher.senderMatches("01712345678", "+8801812345678"))
    }

    // ---------- Pathao Drive ----------
    @Test fun pathaoOrderShownWhileOnline() =
        assertFalse(pathaoDecide("New ride request", "Pickup: Banani 11, 1.2 km away", online = true).block)

    @Test fun pathaoBanglaOrderShownWhileOnline() =
        assertFalse(pathaoDecide("নতুন রাইড রিকোয়েস্ট", "পিকআপ: মিরপুর ১০", online = true).block)

    @Test fun pathaoOrderBlockedWhileOffline() {
        val d = pathaoDecide("New ride request", "Pickup: Banani 11", online = false)
        assertTrue(d.block)
        assertTrue(d.reason, d.reason.contains("offline"))
    }

    @Test fun pathaoOfferShownWhileOnline() =
        assertFalse(pathaoDecide("Special offer", "Complete 10 trips today for a bonus", online = true).block)

    @Test fun pathaoOtherNotificationBlockedEvenOnline() =
        assertTrue(pathaoDecide("Pathao", "Rate your experience with us!", online = true).block)

    @Test fun pathaoRatingPromptBlockedEvenOnline() =
        assertTrue(pathaoDecide("Pathao", "Rate your last trip experience", online = true).block)

    @Test fun pathaoOtherNotificationBlockedOffline() =
        assertTrue(pathaoDecide("Pathao", "We miss you. Come back!", online = false).block)

    @Test fun pathaoRulesDontTouchOtherApps() =
        assertFalse(Engine.decideWith(noti("com.whatsapp", "Mom", "new order of groceries"), pathaoRules, null, online = false).block)

    // ---------- matcher syntax ----------
    @Test fun andSyntax() {
        val hay = "Flat 50% discount this weekend"
        assertTrue(Matcher.keywordMatches("flat + discount", hay.lowercase(), hay))
        assertFalse(Matcher.keywordMatches("flat + cashback", hay.lowercase(), hay))
    }

    @Test fun wildcardSender() {
        assertTrue(Matcher.senderMatches("GP*Offer*", "GP-Offer"))
        assertTrue(Matcher.senderMatches("GP*Offer*", "gp offers"))
        assertFalse(Matcher.senderMatches("GP*Offer*", "GPS"))
    }

    @Test fun channelRule() {
        val r = Rule(packages = mutableListOf(pathao), action = RuleAction.BLOCK, channels = mutableListOf("promotions"))
        assertTrue(Engine.decideWith(noti(pathao, "x", "y", channel = "promotions"), listOf(r), null, false).block)
        assertFalse(Engine.decideWith(noti(pathao, "x", "y", channel = "ride_request"), listOf(r), null, false).block)
    }

    @Test fun disabledRuleIgnored() {
        val r = Rule(packages = mutableListOf(ALL_APPS), action = RuleAction.BLOCK, enabled = false)
        assertFalse(Engine.decideWith(noti("a.b", "x", "y"), listOf(r), null, false).block)
    }

    // ---------- learning ----------
    @Test fun learnerNeedsExamplesThenBlocks() {
        val pkg = "com.example.shop"
        assertNull(Learner.unwantedProbability(pkg, "Mega sale flat discount today"))
        Learner.train(pkg, "Mega sale: flat 40% discount today", true)
        Learner.train(pkg, "Flash sale ends tonight, discount on shoes", true)
        Learner.train(pkg, "Weekend sale — big discount on bags", true)
        Learner.train(pkg, "Your order #4411 has been shipped", false)
        Learner.train(pkg, "Your order was delivered", false)
        val spam = Learner.unwantedProbability(pkg, "Huge discount sale starts now")
        val ham = Learner.unwantedProbability(pkg, "Your order #5520 has been shipped")
        assertNotNull(spam); assertNotNull(ham)
        assertTrue("spam p=$spam", spam!! >= 0.9)
        assertTrue("ham p=$ham", ham!! < 0.5)
        val d = Engine.decideWith(noti(pkg, "Shop", "Huge discount sale starts now"), emptyList(), AppSettings(pkg), false)
        assertTrue(d.block)
        assertEquals(false, Engine.decideWith(noti(pkg, "Shop", "Your order #5520 has been shipped"), emptyList(), AppSettings(pkg), false).block)
    }

    @Test fun suggestKeywordsPicksWords() {
        val s = Matcher.suggestKeywords("Rate your experience with Pathao", "x.y")
        assertTrue(s, s.isNotBlank() && s.contains(" + "))
    }

    // ---------- crypto / trading alerts (from user's screenshot) ----------
    private val crypto = listOf(Presets.cryptoRule())
    private fun cryptoDecide(pkg: String, title: String, text: String) = Engine.decideWith(noti(pkg, title, text), crypto, null, false)

    @Test fun cryptoAlertsFromScreenshotBlocked() {
        assertTrue(cryptoDecide("com.primexbt.trade", "🔥 BTC/USD: -1.24% move expected", "New trading idea — view analysis →").block)
        assertTrue(cryptoDecide("a.b", "↘ BTC price alert", "BTC just dropped below \$59,000. Tap to view").block)
        assertTrue(cryptoDecide("com.kubi.kucoin", "BTC Falls", "BTC falls below \$59000 and is now at \$58,9").block)
        assertTrue(cryptoDecide("c.d", "BTC Price Plunge", "BTC price has fallen below 59000 USDT, now").block)
        assertTrue(cryptoDecide("c.d", "ETH surges", "Ethereum is up 6% today").block)
    }

    @Test fun cryptoRuleKeepsOtherThings() {
        assertFalse(cryptoDecide("weather", "29° in Dhaka", "Clear sky").block)
        assertFalse(cryptoDecide("com.kubi.kucoin", "Withdrawal successful", "Your withdrawal of 0.01 BTC has been sent").block)
        assertFalse(cryptoDecide("com.kubi.kucoin", "Security alert", "New login to your account. BTC price alert settings changed").block)
        assertFalse(cryptoDecide("shop", "Price drop!", "Shoes now 20% off").block)
        assertFalse(cryptoDecide("chat", "Sol", "Are you coming tonight?").block)
    }
}
