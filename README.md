<div align="center">

<img src="docs/hero.png" alt="HabitGrid on a laptop and a phone: colour-tinted habit cards full of daily squares" width="100%">

# HabitGrid

**One square a day. Watch the colour fill in as the habits stick.**

A heatmap habit tracker for the browser and your phone, with home-screen widgets, cloud sync, a focus timer and printable paper trackers.

[**Open the app →**](https://habitgrid.web.app) &nbsp;·&nbsp; [Try the demo](https://habitgrid.web.app/?demo) &nbsp;·&nbsp; [Report a bug](https://github.com/Kris102/HabitGrid/issues)

![Vanilla JS](https://img.shields.io/badge/vanilla-JavaScript-f7df1e?style=flat-square&logo=javascript&logoColor=black)
![Single file](https://img.shields.io/badge/app-one%20HTML%20file-e34f26?style=flat-square&logo=html5&logoColor=white)
![PWA](https://img.shields.io/badge/installable-PWA-5a0fc8?style=flat-square&logo=pwa&logoColor=white)
![Firebase](https://img.shields.io/badge/sync-Firebase-ffca28?style=flat-square&logo=firebase&logoColor=black)
![Widgets](https://img.shields.io/badge/widgets-Scriptable-2dd4bf?style=flat-square&logo=apple&logoColor=white)

</div>

---

## ✦ Glow mode

Every card takes on its habit's colour: dark at the top, richer toward the bottom, with crisp squares and a tick that fills in when the day is done. Switch it on in **Settings › Glow**.

<p align="center">
  <img src="docs/desktop-glow.png" alt="Glow mode on desktop: four habit cards tinted orange, purple, green and blue" width="100%">
</p>

## 📱 Made for the phone

Add it to your home screen and it behaves like an app: a tab bar for Habits, Supplements, Plan, Focus and Settings, two cards across, and one tap to log.

<table>
  <tr>
    <td align="center"><img src="docs/phone-grid.png" alt="Phone grid of habit cards in Glow mode" width="240"><br><sub><b>Grid</b>: tap the tick to log</sub></td>
    <td align="center"><img src="docs/phone-plan.png" alt="Phone Plan tab with what is left today" width="240"><br><sub><b>Plan</b>: what's left today, and why</sub></td>
    <td align="center"><img src="docs/phone-stats.png" alt="Phone Stats view with weekday and month bars" width="240"><br><sub><b>Stats</b>: how it's really going</sub></td>
    <td align="center"><img src="docs/phone-light.png" alt="Phone grid in light mode" width="240"><br><sub>Light, dark or Glow</sub></td>
  </tr>
</table>

## 🧩 Home-screen widgets

Three layouts (**list**, **grid** and **ring**) in light, dark or pure black, at any size. Pick a style in **Settings › Widget style**, see a live preview, and apply it. Runs through the free [Scriptable](https://scriptable.app) app.

<p align="center">
  <img src="docs/widgets.png" alt="Widgets: grid and ring small, list and grid medium, grid and ring large" width="100%">
</p>

## 📊 Insights

A weekly review, trend lines you can hover, a share-of-check-ins donut, your 30-day rate against the 30 days before, perfect days, best streak, your strongest and weakest weekdays, month-by-month trends, and habits you tend to skip together.

<p align="center">
  <img src="docs/desktop-insights.png" alt="Insights: rate tiles, weekday bars, month bars, a per-habit table" width="100%">
</p>

## Everything else

|  |  |
|---|---|
| 🟩 **Heatmap grid** | One square a day, up to four levels. Compact (8, 12 or 20 weeks), Year and Month views. |
| 🔥 **Streaks & weekly targets** | Daily habits or "3× a week". Rest days inside a met week show as a dot, not a gap. |
| 📏 **Steps, km and sleep** | Give a habit a unit and a daily goal. Days that fall short fill part of the square, here and on the widget. Sleep works out the hours from your bedtime and wake-up time. |
| 💊 **Supplements** | A separate section with doses per day, a tick that turns indigo when taken, and a running-low warning. |
| ⏱️ **FocusTime** | Stopwatch, Pomodoro or manual entry, logged against goals and linked to habits. Optional bells, a "still there?" check, and a review of the end time before it saves. |
| 🖨️ **Paper tracker** | Print a monthly sheet, fill it in by hand, photograph it, and HabitGrid reads the marks. |
| ☁️ **Cloud sync** | Sign in with Google to sync across devices, with automatic cloud backups. |
| ↕️ **Reorder** | Cards jiggle like iPhone icons. Drag them, then tap ✓. |
| 🗓️ **Plan tab** | What's left today, most important first, each with a reason: a streak at stake, a weekly target that needs today, a weekday you often skip. One tap logs it, or copy it to plan your day with an AI. |
| 📝 **Day notes** | Right-click a square (⌥-click on a Mac, hold on a phone) to add a note. Mark a sick or travel day **excused** so it doesn't break your streak. |
| ✦ **Ask an AI** | One tap copies your habits, targets, streaks, notes and insights as text, ready to paste into ChatGPT, Claude or Gemini for suggestions. |
| 🔌 **Claude connector** | Connect HabitGrid to Claude in Settings, then ask what's left today, how your week went, or to log things for you. See [connector/](connector/README.md). |
| 🔔 **Reminders** | A daily nudge at the time you pick, only when something's still left. Sent by the iPhone widget, or by the open tab on a computer. |
| ⚙️ **Make it yours** | Show or hide month labels, day labels, stats and the Today buttons. Undo on every change. |

<p align="center">
  <img src="docs/desktop-year.png" alt="Year view" width="49%">
  <img src="docs/desktop-settings.png" alt="Settings panel with the widget picker" width="49%">
</p>

<details>
<summary><b>Paper tracker example</b></summary>
<br>
<p align="center"><img src="docs/paper-scan.jpg" alt="A printed HabitTracker sheet with ticks, ready to scan" width="70%"></p>
</details>

## Getting started

1. Open **[habitgrid.web.app](https://habitgrid.web.app)**, or the [demo](https://habitgrid.web.app/?demo) to see it filled in (nothing is saved).
2. Tap **+** to add a habit, then tap today's square or the tick to log.
3. On iPhone: **Share › Add to Home Screen** for the full-screen app.
4. Optional: sign in under **Settings › Account & sync** (the cloud button on a computer) to keep your data on every device.

Without signing in, everything stays in your browser's local storage.

## Project layout

```
HabitGrid/
├── index.html             the whole app: HTML, CSS and JS in one file
├── scriptable-widget.js   the iOS home-screen widget
├── sw.js                  offline support
├── manifest.webmanifest   install as an app
└── firebase-config.js     public Firebase web config
firestore.rules            who can read and write what
SETUP-CLOUD.md             how to set up your own Firebase project
docs/                      README images
```

No build step and no framework. Open `HabitGrid/index.html` in a browser and it runs. To host your own copy with sync, follow [SETUP-CLOUD.md](SETUP-CLOUD.md).

---

<div align="center"><sub>Started as one of my first web projects, inspired by the GitHub contribution graph.</sub></div>

## 👋 Made by

**Krishank Joy** · [Instagram](https://www.instagram.com/toshinnnn/) · [LinkedIn](https://www.linkedin.com/in/krishank-joy/) · [GitHub](https://github.com/Kris102)
