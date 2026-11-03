# Web Push Setup

Chemato provides in-app alerts, foreground browser notifications, and OneSignal web push. Notification permission is requested only after a user opts in from **Profile > Notification Settings**.

The public OneSignal App ID is configured in `chemato-push-config.js`. `chemato-push.js` attempts OneSignal first and falls back to local browser notifications when the SDK cannot initialize. Local notifications can accompany real-time events while the site is open; they cannot deliver alerts after the site closes.

## OneSignal

1. Confirm the OneSignal Web Push app is configured for `https://chemato.vercel.app` and that the App ID in `chemato-push-config.js` belongs to that app.
2. OneSignal shares Chemato's root worker at `/sw.js`. Do not register another service worker at `/`.
3. Use OneSignal's dashboard to verify the site origin and browser subscription after opting in.

The App ID is public. Keep the OneSignal REST API key and all webhook secrets in Supabase Function secrets; never put them in browser files or source control. Rotate any private key that has been exposed.

## Background Delivery

Background push requires a trusted server-side sender. This static workspace does not contain the referenced Supabase Edge Function or database migration. The browser bootstrap and device opt-in are present, but OneSignal background delivery is not complete until server-side events are deployed and verified.

Deploy a server-side event handler and database trigger that:

1. Reads the OneSignal REST API key only from Supabase Function secrets.
2. Authenticates database webhooks before sending.
3. Resolves intended users and respects notification-category and device preferences.
4. Sends to the matching OneSignal external user IDs and avoids duplicate sends.

The app's in-app notification center consumes per-user rows from `notifications`, and account settings save preferences to `user_notification_preferences`. Create and test the required migration/function against the intended Supabase project before deploying. Do not run `supabase db push` from this workspace as-is: its required migration and function sources are absent.

## Browser Limits

HTTPS is required outside localhost. Desktop and Android browser support varies. On iOS/iPadOS 16.4 or newer, web push requires the user to add the site to the Home Screen first.
