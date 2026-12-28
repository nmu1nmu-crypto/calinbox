# CalInbox

A family calendar that turns school messages, emails and photos into events. A parent checks each one before it is added. Reading happens on the phone; nothing is sent to an AI company. "CalInbox" is a working name, kept in `src/brand.ts` and `app.json`.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/core` | Dates, repeats, clashes, shopping and the rule-based message reader. No screens or phone features, so it is quick to test. |
| `src/data` | The plan saved on the phone, and sharing it with the family |
| `src/app`, `src/ui` | Screens and their parts |
| `src/widgets`, `targets` | Phone widgets, the Apple Watch app and its watch face pieces |
| `modules/phone-reader` | The phone's own AI, photo text and PDF text (Swift and Kotlin) |
| `modules/watch-link` | Passes the plan to the watch and brings taps back |
| `supabase` | Database, family access rules and the three server functions |

`ios` and `android` are made by `npx expo prebuild`. Don't edit them by hand.

## Running it

```sh
npm ci
npm run typecheck && npm run lint && npm test
EXPO_PUBLIC_SUPABASE_URL=off npx expo export -c -p web   # without accounts; -c matters, or old settings stay in the build
node scripts/try.mjs http://127.0.0.1:8122               # everyday jobs in a browser; serve dist on that port first
```

`scripts/two-phones.mjs` tests sharing against the real server with throwaway accounts.

App builds are started by hand under Actions: "iPhone app" (with iPad and Apple Watch) and "Android app". Each one also opens the app on a simulator and keeps pictures of the main screens.

## Server settings that aren't in the code

- The account emails are in `supabase/templates`, written by `node scripts/emails.mjs`. After changing one, paste it into Supabase under Authentication, Emails. People type the code from the email, so the sign-in ones must keep `{{ .Token }}`.
- Secrets `INBOUND_USER`, `INBOUND_PASS` and `INBOUND_DOMAIN` for forwarded email. Without them the function refuses everything.
- Secrets `APNS_KEY` (all the text of the .p8 file), `APNS_KEY_ID` and `APNS_TEAM_ID` for alerts on iPhone and iPad, from a push key made at developer.apple.com. Without them `notify` sends nothing. Android alerts need a Google key and aren't built yet.
- `notify` and `inbound-email` share `_shared/push.ts`, so deploy both after changing it.
- `inbound-email` and `tidy-files` run without a signed-in user (`verify_jwt` off). The first checks its own password, and the second takes no input.

## Website

`calinbox.squareup365.com` is a temporary home on squareUp365's address, set in `src/brand.ts` with the contact email. It holds the front page, privacy, terms and help (words in `src/data/legal.json`, shared with the app) and opens sitter links.

To publish: `npm run build:site`, push the contents of `dist-site` to the `website-live` branch, then deploy that branch to the site in Hostinger. A private repository needs a deploy key for that.
