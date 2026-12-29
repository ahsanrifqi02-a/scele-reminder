# SCELE-Reminder

A lightweight, zero-backend Chromium extension (Side Panel + full web Dashboard) for **`scele.cs.ui.ac.id`** (Fasilkom UI) to track assignments, VPL labs, and quizzes, organize course PDF materials into local folders, and apply a live custom theme to SCELE.

Works on **Google Chrome**, **Microsoft Edge**, **Brave**, and **Arc**.

---

## Features

- **Zero Passwords & 100% Local**: Uses your active `scele.cs.ui.ac.id` browser session. All data stays in `chrome.storage.local` and IndexedDB—never sent to any external server.
- **Persistent Chrome Side Panel (`Alt+Shift+S`)**:
  - Click the toolbar icon (or press **`Alt+Shift+S`**) to dock your upcoming tasks beside SCELE, PDFs, or VS Code Web without closing when you click away.
  - Groups upcoming tasks by urgency (**Due Today**, **This Week**, **Later**) with live countdowns, search, course filter, and quick **Mute / Ignore** actions with **Undo**.
  - **Smart Tab Navigation**: Clicking a task navigates in-place if your active tab is already on `scele.cs.ui.ac.id`, or opens a new tab when you're working in another tab.
- **Full Dashboard (`Tasks` · `Calendar` · `Materials`)**:
  - **Tasks**: Urgency timeline (`Overdue`, `Due Today`, `This Week`, `Upcoming`, `Submitted`), search, course filter, **Hide past** toggle, and **Ignored** view with one-click **Restore**.
  - **Calendar**: Monthly and weekly deadline calendar view.
  - **Materials (Per-Course PDF Organizer)**: Assign any local folder on your computer to each active course (via the browser's File System Access API), scan SCELE on-demand for lecture PDFs (`mod/resource`, `mod/folder`, and direct PDF links), preview & select only new non-duplicate files, and save them flat or organized into SCELE section subfolders.
- **Tracks Assignments, VPL & Quizzes**: Automatically syncs active (`In progress`) courses plus any pinned courses, detects submission/attempt status (`Submitted`, `Draft`, `Not submitted`), and skips false reminders for completed work.
- **Multi-Stage Desktop Notifications**: Customizable alerts before deadlines (default: `24h`, `6h`, `1h` before) plus a toolbar badge count for upcoming unsubmitted tasks.
- **Live Custom SCELE Page Theme**: Apply dark mode or custom colors directly to `scele.cs.ui.ac.id` using presets (**Slate Dark**, **Midnight**, **Warm Dark**, **AMOLED**, **Soft Paper**), color pickers, or hex codes.
- **Consistent Light & Dark UI**: Built with local offline **Lexend** typography, accessible keyboard navigation, and zero external scripts (Manifest V3 compliant).

---

## Quick Start (3 Steps)

Once installed (see installation steps below):

1. **Sign in to SCELE**: Open [https://scele.cs.ui.ac.id](https://scele.cs.ui.ac.id) and log in with your UI SSO account.
2. **Open the Side Panel & Sync**: Click the **SCELE-Reminder** toolbar icon (or press **`Alt+Shift+S`**) and click **Sync (↻)** to load your active courses and upcoming deadlines.
3. **Organize Course PDFs (Optional)**: Click **Open dashboard** → switch to the **Materials** tab → click **Choose folder** on any course, then click **Scan PDFs** to download only new lecture PDFs straight into your local folder.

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
5. *(Recommended)* Click the **Puzzle piece** icon in your browser toolbar and **Pin** **SCELE Assignment Reminder** so you can always see the upcoming task counter and open the Side Panel in one click.

---

## Customization Tips

- **Dark Mode & Custom Theme for SCELE**:  
  Open the Dashboard and click the **Palette** icon in the header. Pick a preset or customize background, surface, text, and link accent colors live. You can also toggle the SCELE page theme on/off quickly from the Side Panel header.
- **Per-Course PDF Folder Organization**:  
  In Dashboard → **Materials**, assign a local folder per course. Inside the **Scan PDFs** preview modal, you can toggle **Section subfolders** on or off per course (default: flat directly inside the course folder). Previously downloaded files and files already in the folder are automatically detected and unchecked to prevent duplicates.
- **Reminder Timing & Sync Frequency**:  
  Open **Settings (⚙)** (from either the Dashboard or Side Panel header) to toggle desktop notifications, adjust background sync frequency, or add/remove reminder intervals (e.g., `48h`, `24h`, `6h`, `1h`).
- **Missing a Course? (Pinned Courses)**:  
  Open **Settings (⚙)** → expand **Advanced settings** → **Pinned courses**, paste the course URL (e.g. `https://scele.cs.ui.ac.id/course/view.php?id=4230`), click **Add course**, and press **Sync**.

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
3. Expand **Advanced settings** → **Pinned courses**, paste the course URL (or just the numeric ID like `4230`), and click **Add course**.
4. Click **Done**, then press **Sync**. That course's assignments, VPL labs, quizzes, and PDF materials will now always sync alongside your active courses.

*(Note: Assignments or quizzes that have **no due date / closing date** set in Moodle, or deadlines hosted only on external sites like DOMjudge/Gradescope, cannot be tracked automatically.)*

---

## Troubleshooting

- **"SCELE session expired"**: Click **Sign in**, log in to `scele.cs.ui.ac.id` with UI SSO, then press **Sync** again.
- **Browser asks for folder permission again after restarting**: This is normal Chromium security behavior for the File System Access API—just click **Allow** once per browser session when downloading PDFs to a saved folder.
- **Desktop notifications aren't popping up**: Open **Settings (⚙)** → expand **Advanced settings** → click **Send test**. If nothing appears, check that notifications are allowed for your browser in Windows **Settings → System → Notifications** (or macOS **System Settings → Notifications**).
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
