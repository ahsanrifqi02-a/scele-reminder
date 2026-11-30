# SCELE Assignment Reminder

A zero-backend Chromium (Chrome / Edge / Brave / Arc) Manifest V3 extension and web dashboard for `scele.cs.ui.ac.id` (Fasilkom UI Moodle LMS).

## Features
- **Session-Based Sync**: Reads upcoming assignments from your active `scele.cs.ui.ac.id` browser session (no passwords or API keys stored).
- **Submission Status Check**: Checks whether each assignment is already submitted, saved as a draft, or not yet submitted—skipping reminders for completed work.
- **Multi-Stage Notifications**: Customizable desktop notifications (default: 24h, 6h, and 1h before due date) and an extension icon badge counter.
- **Dashboard & Popup**: Urgency timeline (`Overdue`, `Today`, `This week`, `Upcoming`, `Submitted`), Monthly/Weekly Calendar view, course filter, search, and Light/Dark mode.
- **Privacy First**: All data stays locally in `chrome.storage.local` and is never sent to any external server.

## Install (Unpacked)
1. Build the extension (or download the prebuilt `dist/` release zip):
   ```bash
   npm install
   npm run build
   ```
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the `dist/` folder.
4. Log in to `https://scele.cs.ui.ac.id`, then click the extension icon and press **Sync**.

## Development
```bash
npm install
npm test      # Run Vitest unit tests
npm run build # Typecheck and build MV3 bundle into dist/
```
