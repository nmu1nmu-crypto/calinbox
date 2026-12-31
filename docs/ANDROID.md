# Getting CalInbox onto Google Play

Same process as squareUp365, in the same Play developer account ("High Holly", an organisation account, so there is no 12-tester rule). App ID: `app.calinbox`, permanent once created.

Start **Actions › Android to Google Play** by hand. It builds and signs the app, checks the signature and lists its permissions. With "Send it to Google Play" ticked it also uploads to internal testing. To send a build made earlier, give its run number instead; nothing is built again.

Every app change goes to both phones: whenever a commit goes to TestFlight, send the same commit to Google Play internal testing.

## One-time setup

1. **Signing key.** This repository is public, so never make the key in GitHub Actions or keep it as a download there: anyone could take it. Make it on your own computer with `keytool` (type JKS, alias `upload`, one password for both), keep a safe copy, and save two GitHub secrets: `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD`. If it is lost, Play Console can reset it.
2. **Create the app** in Play Console: CalInbox, `app.calinbox`, English (United Kingdom), app, free.
3. **Testers.** Under Testing › Internal testing › Testers, tick the "CalInbox testers" list. The first upload also worked from GitHub, so none is needed by hand.
4. **Uploads from GitHub.** In Play Console › Users and permissions, give the existing `play-upload` service account access to CalInbox with "Release apps to testing tracks". Save its JSON key as the secret `PLAY_SERVICE_ACCOUNT_JSON`. Uploads arrive as drafts, to publish in Play Console, until the repository variable `PLAY_RELEASE_STATUS` is `completed`.
5. **Alerts.** Save the text of Firebase's `google-services.json` as the secret `GOOGLE_SERVICES`, and the Firebase service account's JSON as `FCM_KEY` in Supabase. Without them the app works, but nobody is told when another phone changes the plan.

## Store listing

- Name: `CalInbox: Family Calendar`
- Short description: `School messages become family plans. You check each one before it's added.`
- Category: Parenting. Email and website: `contact` and `site` in `src/brand.ts`.
- Pictures: `calinbox-play` in the project files (icon, feature graphic, four phone screens from the "Android app" run, cut to Google's 2:1 limit).

Full description:

> CalInbox turns school messages, emails and photos of letters into plans the whole family can see.
>
> Share a message or take a photo. CalInbox finds the date, time and place on your phone. You check it, then add it. Nothing is sent to an AI company.
>
> - See everyone's day side by side, with a colour for each person
> - Spot clashes and lifts nobody has picked up yet
> - Ask who can drive, and get a yes or no
> - Keep shopping, meals and chores in the same place
> - Send a sitter a link that runs out by itself
> - Connect the calendars already on your phone
>
> No adverts and no tracking.

## App content answers

Read the current privacy page again before sending these.

- Privacy policy: `/privacy` on the website. Deleting an account: `/help` on the website, and Settings in the app.
- Ads: none. Financial features, health and government: none.
- App access: sign-in is by emailed code, which a reviewer can't receive. Say: "No sign-in needed. Tap 'Look around with a sample family' or 'Just use it on this phone'." Google may still ask for a working account before a public release.
- Target audience: 13 to 15, 16 to 17, and 18 and over. Not under 13.
- Content rating: people can message each other within their own family, so answer Yes to users interacting. No to the rest.
- Data safety: encrypted in transit, and people can ask for deletion. Nothing is shared or used for adverts. All of it is collected for App functionality:
  - Name, email address and user IDs (email and user ID are needed only for an account)
  - Photos (family pictures), calendar events, in-app messages, other content people add
  - Device or other IDs (the alert code), once alerts are on
  - Purchase history, once payments are on
