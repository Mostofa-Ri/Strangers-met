# Someone is Here — simple no-email chat

This version has **no email/password login**. Visitors sign in anonymously in the background. Your host page also signs in anonymously, then you authorize your own browser once by copying its Firebase anonymous UID into the config and database rules.

GitHub Pages only hosts the static website. Firebase is still needed for live messages between different devices.

## A. Firebase setup (one time)
1. Create a project at https://console.firebase.google.com/
2. Add a Web App and copy its config.
3. Authentication → Sign-in method → enable **Anonymous**. No email account is needed.
4. Realtime Database → Create database.
5. Copy the web app values into `firebase-config.js` (`apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId`).

## B. Authorize your own device (one time)
1. Upload the files to GitHub and turn on GitHub Pages (instructions below), or test with VS Code Live Server.
2. On YOUR phone/computer/browser, open `admin.html`.
3. The page displays a device UID. Copy it.
4. Paste that UID into `ADMIN_UID` in `firebase-config.js`.
5. In `database.rules.json`, replace every `PASTE_ADMIN_DEVICE_UID` with the same UID. Publish those rules in Firebase → Realtime Database → Rules.
6. Commit the updated `firebase-config.js` to GitHub and refresh `admin.html`.

The admin page uses anonymous Firebase authentication and remembers that browser's anonymous user. Do not clear browser/site data or use a different browser after setup, or the UID may change and you'll need to repeat this authorization step. The dashboard is not protected by an email/password screen, but Firebase rules restrict its data access to the authorized device UID.

## C. GitHub Pages
1. Create a repository on https://github.com/
2. Upload all files in this folder to the repository root.
3. Repository Settings → Pages → Deploy from a branch → choose `main` and `/ (root)` → Save.
4. Share the resulting GitHub Pages URL (the `index.html` page) with your visitor.
5. Keep `admin.html` for yourself. It is not linked from the visitor page.

## D. Test
Open your visitor link in another browser/device, press Start chatting, then open `admin.html` on your authorized device. Send messages both ways. New chat creates a fresh chat session that still appears in your admin dashboard.

## Important limitations
- This is a simple starter, not a hardened public messaging service. Anyone who gets the visitor URL can start a chat.
- Your admin device identity is a security credential. Do not share your configured admin files or UID. If it is exposed, rotate the admin UID/rules.
- Firebase free-tier quotas and availability apply. For public use, add Firebase App Check, rate limits, abuse reporting, and a data retention/deletion plan.
- The displayed crowd size is part of the playful design, not a count of real people.
- The surprise reveal is sent only when you press the reveal button.
