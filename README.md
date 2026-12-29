# SCELE Assignment Reminder

A lightweight, zero-backend browser extension and web dashboard for **`scele.cs.ui.ac.id`** (Fasilkom UI) so you never miss an assignment, VPL lab, or quiz deadline—plus a live customizable dark/color theme for SCELE itself.

Works on **Google Chrome**, **Microsoft Edge**, **Brave**, and **Arc**.

---

## Features

- **Zero Passwords Stored**: Uses your active `scele.cs.ui.ac.id` browser session. Everything stays locally in your browser (`chrome.storage.local`) and is never sent to any server.
- **Tracks Assignments, VPL & Quizzes**: Automatically syncs your active (`In progress`) courses, checks submission/attempt status (`Submitted`, `Draft`, `Not submitted`), and skips false reminders for completed work.
- **Multi-Stage Desktop Notifications**: Get alerted before deadlines (default: `24h`, `6h`, and `1h` before—fully customizable) plus a clean badge count on the toolbar icon for upcoming tasks.
- **Clean Dashboard & Popup**:
  - **Popup Preview**: Quick list of upcoming tasks only (no past clutter) + one-click SCELE theme toggle.
  - **Full Dashboard**: Urgency timeline (`Overdue`, `Today`, `This week`, `Upcoming`, `Submitted`), **Monthly / Weekly Calendar**, course filter, search, and a **Hide past** toggle.
- **Custom SCELE Page Theme**: Apply dark mode or your own colors directly to `scele.cs.ui.ac.id` live using presets, color wheels, or hex codes (background, cards, font, and link colors).

---

## Step-by-Step Installation Guide

### What You Need
- A Chromium browser (**Chrome**, **Edge**, **Brave**, or **Arc**)
- **Node.js** (v18 or newer) — download from [nodejs.org](https://nodejs.org/) if you don't have it installed yet.

---

### Step 1: Download the Project

**Option A — Using Git:**
```bash
git clone https://github.com/ahsanrifqi02-a/scele-reminder.git
cd scele-reminder
```

**Option B — Without Git (ZIP download):**
1. On this GitHub page, click the green **`<> Code`** button → **Download ZIP**.
2. Extract the ZIP file to a permanent folder on your computer (for example, `Documents/scele-reminder`).  
   > **Important:** Don't delete this folder after installing—your browser loads the extension directly from it.

---

### Step 2: Build the Extension

Open a terminal (Command Prompt, PowerShell, or Terminal) inside the `scele-reminder` folder and run:

```bash
npm install
npm run build
```

When it finishes, you will see a new **`dist/`** folder inside `scele-reminder`.

---

### Step 3: Load It Into Your Browser

1. Open your browser's Extensions page:
   - **Chrome**: go to `chrome://extensions`
   - **Edge**: go to `edge://extensions`
   - **Brave**: go to `brave://extensions`
   - **Arc**: go to `arc://extensions`
2. Turn **ON** **Developer mode** (toggle switch in the top-right corner, or left sidebar in Edge).
3. Click **Load unpacked**.
4. Select the **`dist`** folder inside `scele-reminder` (not the outer folder—make sure you pick `dist`).
5. *(Recommended)* Click the **Puzzle piece** icon in your browser toolbar and **Pin** **SCELE Assignment Reminder** so you can always see the upcoming task counter.

---

### Step 4: Sync With SCELE

1. Open [https://scele.cs.ui.ac.id](https://scele.cs.ui.ac.id) and sign in with your UI SSO account.
2. Click the **SCELE Assignment Reminder** icon in your toolbar.
3. Click the **Sync** button (↻).
4. Click **Open dashboard** to view all deadlines, switch to Calendar view, or customize your settings.

---

## Customization Tips

- **Dark Mode & Custom Theme for SCELE**:  
  Open the Dashboard and click the **Palette** icon in the top-right header. Pick a preset (**Google Dark**, **Midnight**, **Warm Dark**, **AMOLED**, **Soft Paper**) or use the color wheels / hex inputs to customize background, card, font, and link colors live. You can also toggle it on/off quickly using the Palette icon in the Popup.
- **Missing a Course? (Pinned Courses)**:  
  If a lecturer didn't set the course dates properly so Moodle hides it from *In Progress*, open **Settings (⚙)** → **Pinned courses**, paste the course URL (e.g. `https://scele.cs.ui.ac.id/course/view.php?id=4230`), click **Add**, and press **Sync**.
- **Reminder Timing**:  
  Open **Settings (⚙)** to add/remove reminder intervals (e.g., `48h`, `24h`, `6h`, `1h`), change the background sync frequency, or click **Test notification** to verify desktop alerts work.

---

## Updating to a Newer Version

If you installed with Git:
```bash
cd scele-reminder
git pull
npm install
npm run build
```
Then go to `chrome://extensions` and click the **Reload (↻)** icon on the extension card.

---

## Why Isn't One of My Courses Showing Up? (How to Fix It)

To avoid cluttering your dashboard with courses from previous semesters, the extension only auto-discovers courses that Moodle marks as **`In progress`**.

Sometimes a lecturer duplicates a course from a previous semester or forgets to update the course start/end dates in SCELE—causing Moodle to classify that course as **Past** or **Future** instead of **In progress**, so it won't show up automatically.

**How to fix it in 10 seconds:**
1. Open the missing course on SCELE and copy its URL from the address bar (for example: `https://scele.cs.ui.ac.id/course/view.php?id=4230`).
2. Open the extension **Dashboard** → click **Settings (⚙)** in the top-right.
3. Scroll to **Pinned courses**, paste the course URL (or just the numeric ID like `4230`), and click **Add**.
4. Click **Done**, then press **Sync**. That course's assignments, VPL labs, and quizzes will now always sync alongside your active courses.

*(Note: Assignments or quizzes that have **no due date / closing date** set in Moodle, or deadlines hosted only on external sites like DOMjudge/Gradescope, cannot be tracked automatically.)*

---

## Troubleshooting

- **"SCELE session expired"**: Click **Sign in**, log in to `scele.cs.ui.ac.id` with UI SSO, then press **Sync** again.
- **Desktop notifications aren't popping up**: Open **Settings (⚙)** → click **Test notification**. If nothing appears, check that notifications are allowed for your browser in Windows **Settings → System → Notifications** (or macOS **System Settings → Notifications**).
- **Custom SCELE theme didn't apply to an already-open tab**: Refresh the SCELE tab once after loading/reloading the extension.

---

## Development

```bash
npm install
npm test      # Run Vitest unit tests
npm run build # Typecheck and build the MV3 extension into dist/
```

---

## License

This project is licensed under the [MIT License](LICENSE).
