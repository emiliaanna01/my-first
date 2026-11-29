# NotiFilter: Android notification filter

Removes unwanted notifications from any app, using rules you set per app and what it learns from your feedback.

**Install:** download [`NotiFilter.apk`](NotiFilter.apk) to your phone and open it (allow "install unknown apps").

## First run
1. **Home → Grant access**, then switch NotiFilter on.
   If the switch is greyed out ("Restricted setting"): **App info → ⋮ → Allow restricted settings**, then try again.
2. **Home → Battery: don't restrict**, so Xiaomi, Oppo, Samsung and similar phones don't kill it.
3. Optional: add the **"I'm online"** Quick Settings tile (pull down the shade → edit tiles).

## Built-in filters
| Where | What happens |
|---|---|
| **Pathao Drive** | Order, offer, request and delivery alerts are shown **only while you're online**. Everything else from Pathao Drive is blocked. "Online" is detected from Pathao's persistent notification, or from the manual switch/tile. |
| **SMS apps** | Promotions from GP, Robi, Banglalink, Airtel and Teletalk are blocked, plus GB/minute pack offers from any sender. **OTP and verification codes are always shown**, and so are "recharge successful" confirmations. |

## Teaching it
Open **Log** and tap any notification. From there you can:
- **Block notifications like this…**: opens a rule with keywords already suggested.
- **Always allow like this…**
- **Block this sender** / **Block this notification type (channel)**
- **👎 Unwanted / 👍 Wanted**: after 3 👎 and 2 👍 for an app, it filters that app on its own.
- **Show it again**: brings back something that was blocked by mistake.

### Rule syntax
- Keywords: one per line, and any line can match. `cashback + offer` needs both words. `re:` starts a regex.
- Senders: a match ignores case, spaces and punctuation. `*` is a wildcard (`GP*Offer*`).
- Allow rules always win over Block rules.

**Import / Share rules** (Home) moves rule sets as JSON text, for example rules written for you from screenshots.

## Limits
- Android doesn't let an app stop another app's notification before it appears. NotiFilter removes it instantly, so on some phones you may hear a very short sound.
- Blocking a notification doesn't delete the SMS. It stays in your inbox.
- Ongoing notifications (music, navigation, "you're online") are left alone.

## Build
```bash
./gradlew testReleaseUnitTest assembleRelease
```
The signing key in `keystore/` is committed on purpose, so every rebuild installs as an update and keeps your rules. It is not a secret-grade key.
