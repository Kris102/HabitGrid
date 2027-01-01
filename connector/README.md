# HabitGrid connector for Claude

Lets Claude read your habits and log entries for you, on the web, the desktop app and the phone app.

## How it works

- HabitGrid › Settings › Connect to Claude makes a private key and writes a summary (the last 120 days) to `claude/{key}` on every sync.
- `worker.js` is a small MCP server on Cloudflare Workers. Claude sends it the key in a request header, and it reads that summary.
- Entries go to `claude/{key}/inbox`. HabitGrid adds them, with an Undo, the next time it's open, then clears them.
- The server never touches your main data. Disconnect, or New key, stops the old key working.

Tools: `get_today`, `get_history`, `get_focus`, `log_habit`, `log_sleep`, `add_day_note`, `log_focus`, `cancel_entry`.

## Put it online (once)

1. Make a free Cloudflare account at <https://dash.cloudflare.com/sign-up>.
2. In this folder, sign in: `npx wrangler login`
3. Publish the service: `npx wrangler deploy`. It prints an address ending in `workers.dev`. On a new account it also registers a workers.dev name taken from the folder's name; if that name is taken, run it from a copy of this folder with another name. A new address can take a few minutes to answer.
4. Put that address plus `/mcp` in `HabitGrid/firebase-config.js` as `window.HABITGRID_CONNECTOR`, then deploy the site. The Settings section stays hidden until this is set.

The database rules in `firestore.rules` must be deployed first: `firebase deploy --only firestore:rules`.

## Connect Claude

Follow the steps in HabitGrid › Settings › Connect to Claude: add a custom connector with the address, choose **API key**, and paste the key.
