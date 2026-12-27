# Facebook order bot: setup

The bot reads messages sent to your Facebook Page, lists the orders for you to check and prepares replies. Replies are built only from today's menu and prices you saved. In Setup you choose whether you send them or the bot does.

## 1. Put it online (Netlify)
Create a new Netlify project from this folder, then add these under Project configuration, Environment variables. Mark them as secret and deploy again afterwards.

| Name | What it is |
| --- | --- |
| `DASHBOARD_PASSWORD` | The password you will sign in with, at least 10 characters |
| `META_APP_SECRET` | From your Facebook app: App settings, Basic, App secret |
| `PAGE_ACCESS_TOKEN` | Needed to send replies from the order page. Also lets it show customer names |
| `GOOGLE_MAPS_KEY` | Optional. Looks up written addresses and road distances. Turn on the Geocoding API and the Routes API for it, and limit the key to those two |
| `DEEPSEEK_API_KEY` | Your DeepSeek key. The bot then uses DeepSeek |
| `ANTHROPIC_API_KEY` | Your own Claude key, if you want Claude instead |
| `AI_MODEL` | Optional. Another model of the same AI, for example `deepseek-v4-pro` or `claude-haiku-5-5` |

The database comes with Netlify. If you add no AI key, the bot uses Claude through Netlify and that uses up Netlify credits. Setup on your order page shows which AI is in use. The site must be open to visitors, because Facebook has to reach it. The orders stay behind your password.

## 2. Connect Facebook
You must be an admin of the Page. Menu names at Meta change now and then.
1. At developers.facebook.com, create an app for a business and add Messenger.
2. Copy the App secret into Netlify as `META_APP_SECRET` and deploy again.
3. Sign in to your order page and open Setup. Copy the Callback URL and Verify token into the app's Messenger webhook settings.
4. Connect your Page there and subscribe it to `messages` and `message_echoes`.
5. Send your Page a test message from an account that has a role in the app. It should show under Chats.
6. To receive messages from everyone, make the app live. Meta may first ask for a review of `pages_messaging` and for business verification.

## 3. Each day
Open Orders and press "Set up today": lunch, dinner or both, pickup or delivery, last order time and which items. Set your shop location and delivery prices once, in Setup.

## 4. Connect the Google Sheet
Open Setup on your order page and follow the four steps there.

## For developers
`npm install`, then `npm run check`, `npm test` and `NODE_PATH=$(npm root -g) node test/browser.mjs`. The tests use stand-ins for Facebook, the AI, Google Maps and Google Sheets. Set `TEST_POSTGRES=postgres://user@host:port` to run them on a real PostgreSQL server, which the browser test needs.
