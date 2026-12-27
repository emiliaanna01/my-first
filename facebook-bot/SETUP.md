# Facebook order bot: setup

The bot reads messages sent to your Facebook Page and lists the orders for you to check. It never replies to customers.

## 1. Put it online (Netlify)
Create a new Netlify project from this folder, then add these under Project configuration, Environment variables. Mark them as secret and deploy again afterwards.

| Name | What it is |
| --- | --- |
| `DASHBOARD_PASSWORD` | The password you will sign in with, at least 10 characters |
| `META_APP_SECRET` | From your Facebook app: App settings, Basic, App secret |
| `PAGE_ACCESS_TOKEN` | Optional. Lets the bot show customer names |
| `AI_MODEL` | Optional. Uses another Claude model, for example a cheaper one |

The AI and the database come with Netlify, so they need no keys. The site must be open to visitors, because Facebook has to reach it. The orders stay behind your password.

## 2. Connect Facebook
You must be an admin of the Page. Menu names at Meta change now and then.
1. At developers.facebook.com, create an app for a business and add Messenger.
2. Copy the App secret into Netlify as `META_APP_SECRET` and deploy again.
3. Sign in to your order page and open Setup. Copy the Callback URL and Verify token into the app's Messenger webhook settings.
4. Connect your Page there and subscribe it to `messages` and `message_echoes`.
5. Send your Page a test message from an account that has a role in the app. It should show under Chats.
6. To receive messages from everyone, make the app live. Meta may first ask for a review of `pages_messaging` and for business verification.

## 3. Connect the Google Sheet
Open Setup on your order page and follow the four steps there.

## For developers
`npm install`, then `npm run check`, `npm test` and `NODE_PATH=$(npm root -g) node test/browser.mjs`. The tests use stand-ins for Facebook, Claude and Google Sheets.
