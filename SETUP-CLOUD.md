# Put HabitGrid online with Google sign-in

**Live:** https://habitgrid.web.app (Firebase project `habitgrid-f3r2t`; the old address https://habitgrid-f3r2t.web.app forwards to it).

If you add another address, it needs three things: an entry in Authentication › Settings › Authorized domains; the origin plus `/__/auth/handler` added to the OAuth web client in Google Cloud › APIs & Services › Credentials; and a hosting entry in `firebase.json`.

This takes about 10 minutes and is free on Firebase's Spark plan. You do the account steps; everything in the code is ready.

## 1. Create the Firebase project
1. Go to https://console.firebase.google.com and click **Create a project**. Pick a name, e.g. `habitgrid-yourname`. You can turn Google Analytics off.
2. In the project, click the **</>** (Web) icon to add a web app. Name it `HabitGrid`. Tick **"Also set up Firebase Hosting"**, then click **Register app**.
3. Firebase shows a `firebaseConfig = { … }` block. Copy the values into `HabitGrid/firebase-config.js`, replacing the `null` line:
   ```js
   window.HABITGRID_FIREBASE = {
     apiKey: "…",
     authDomain: "habitgrid-yourname.firebaseapp.com",
     projectId: "habitgrid-yourname",
     appId: "…"
   };
   ```
   These values are not secrets. They identify the project; the security rules decide who can read what.

## 2. Turn on Google sign-in and the database
1. Go to **Build › Authentication › Get started**, then **Sign-in method › Google › Enable**. Choose a support email and click **Save**.
2. Go to **Build › Firestore Database › Create database**. Pick a location near you and start in **production mode**.

## 3. Deploy (from Terminal)
```bash
cd ~/Downloads/HabitGrid
npm install -g firebase-tools
firebase login
firebase use --add            # pick your project, alias "default"
firebase deploy --only hosting,firestore:rules
```
The app is then live at `https://habitgrid-yourname.web.app`.

## 4. Use it
- Open the URL and tap the **cloud** button next to the pill. Choose **Continue with Google**.
- The first time, the data in that browser is uploaded. On any other device, sign in with the same account and it loads automatically. If that device already holds different data, you're asked which copy to keep, and the other copy is saved as a backup.
- **iPhone:** open the URL in Safari, tap **Share › Add to Home Screen**. It then runs like an app, and works offline too.
- The dot on the cloud button shows the sync state: green means synced, orange means syncing, grey means offline (changes sync later), and red means it needs you.

## iPhone widget (Scriptable)
1. Install **Scriptable** (free) from the App Store.
2. In HabitGrid (signed in), open the cloud panel and tap **Set up widget**, then **Copy widget script**.
3. In Scriptable, tap **+**, paste, and name the script `HabitGrid`.
4. Long-press the home screen and choose **Edit Home Screen**. Tap **+**, choose **Scriptable**, pick small, medium or large, and add it. Tap the new widget, set **Script** to HabitGrid, and set **When Interacting** to **Run Script**.
5. Optional: pick its look in HabitGrid › **Settings** (gear) › **Widget style**, which shows a live preview; **Apply** sets it for every widget whose Parameter is empty. To give one widget its own look, type words into its **Parameter** instead. Mix any of them:
   - **Layout:** `list` (default: names, streaks and a strip of recent days), `grid` (squares like the app), `ring` (how much of today is done).
   - **Theme:** `light`, `dark` or `black`. Without one it follows the phone's light/dark mode.
   - **Section:** `supp` shows supplements instead of habits.
   - **Names:** any habit names, comma-separated, show only those. With one name, `grid` shows 20 weeks of it.
   - Examples: `grid`, `ring dark`, `supp ring`, `grid black Japanese Study`, `list Reading, Exercise`.

   Add the same widget more than once with different Parameters. Lock-screen widgets work too.

The widget refreshes about every 15–60 minutes; iOS decides when. It updates whenever any of your devices syncs. **New private link** in the panel cuts off old copies of the script.

## Backups
- **Cloud:** once a day a copy goes into one of two slots. Only the newest 2 are kept. Restore them from the cloud panel; Undo works after a restore.
- **Folder** (Chrome/Edge on a computer, folder button at the bottom of the page): a file is saved daily and only the newest 2 are kept.
- **Export JSON** still works any time.

## Updating the app later
Edit `HabitGrid/index.html`, then run `firebase deploy --only hosting`. Open copies pick up the new version on their next load.
