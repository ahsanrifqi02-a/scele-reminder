import type { AppSettings, SceleThemeConfig } from '../types/assignment';

const STYLE_ID = 'scele-reminder-custom-theme';
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function safeHex(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim())
    ? value.trim()
    : fallback;
}

function isDarkHex(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  // Relative luminance heuristic
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

function buildThemeCss(theme: SceleThemeConfig): string {
  const bg = safeHex(theme.backgroundColor, '#131314');
  const surface = safeHex(theme.surfaceColor, '#1E1F20');
  const text = safeHex(theme.textColor, '#E3E3E3');
  const accent = safeHex(theme.accentColor, '#A8C7FA');
  const dark = isDarkHex(bg);
  const border = dark ? 'rgba(255, 255, 255, 0.055)' : 'rgba(0, 0, 0, 0.06)';
  const muted = dark ? 'rgba(255, 255, 255, 0.65)' : 'rgba(0, 0, 0, 0.6)';
  const successBg = dark ? 'rgba(48, 209, 88, 0.16)' : 'rgba(24, 128, 56, 0.12)';
  const dangerBg = dark ? 'rgba(255, 105, 97, 0.16)' : 'rgba(217, 48, 37, 0.10)';
  const warnBg = dark ? 'rgba(253, 214, 99, 0.14)' : 'rgba(227, 116, 0, 0.10)';
  const infoBg = dark ? 'rgba(138, 180, 248, 0.14)' : 'rgba(11, 87, 208, 0.08)';

  return `
:root {
  color-scheme: ${dark ? 'dark' : 'light'};
  --scele-bg: ${bg};
  --scele-surface: ${surface};
  --scele-text: ${text};
  --scele-accent: ${accent};
  --scele-border: ${border};
  --scele-muted: ${muted};
  --scele-success-bg: ${successBg};
  --scele-danger-bg: ${dangerBg};
  --scele-warn-bg: ${warnBg};
  --scele-info-bg: ${infoBg};
}

html,
body,
#page,
#page-wrapper,
#page-content,
.drawer,
.drawercontent,
#nav-drawer,
#page-footer,
footer#page-footer {
  background-color: var(--scele-bg) !important;
  color: var(--scele-text) !important;
}

#region-main,
#region-main-box,
.card,
.block,
.coursebox,
.activity-item,
.activity-information,
.activity-dates,
.navbar,
.navbar-light,
.navbar-bootswatch,
.secondary-navigation,
.moremenu,
.dropdown-menu,
.modal-content,
.popover,
.list-group-item,
.bg-white,
.bg-light,
.generaltable,
.submissionstatustable,
.quizattemptsummary,
.forumpost,
.box,
.well,
.breadcrumb,
.course-section,
.section.main {
  background-color: var(--scele-surface) !important;
  color: var(--scele-text) !important;
  border-color: var(--scele-border) !important;
}

body,
p,
div,
span,
li,
h1,
h2,
h3,
h4,
h5,
h6,
label,
legend,
th,
td,
caption,
strong,
b,
.navbar-brand,
.nav-link,
.dropdown-item {
  color: var(--scele-text) !important;
}

.text-muted,
.dimmed_text,
.dimmed,
small,
.small {
  color: var(--scele-muted) !important;
}

a,
a span,
.aalink,
.btn-link,
.breadcrumb a,
.nav-tabs .nav-link.active {
  color: var(--scele-accent) !important;
}

a:hover {
  opacity: 0.85;
}

table,
th,
td,
tr,
hr,
.divider,
.dropdown-divider,
.border,
.border-bottom,
.border-top,
.border-left,
.border-right,
.card-header,
.card-footer,
.course-content li.section,
.course-content .section,
.course-content ul.topics li.section,
.course-content ul.weeks li.section,
.section li.activity,
.section .activity,
.activity,
.activity-wrapper,
.activity-item,
.course-section-header,
.nav-tabs,
.nav-tabs .nav-link {
  border-color: var(--scele-border) !important;
}

hr {
  opacity: 0.5 !important;
}

.generaltable tbody tr:nth-of-type(odd),
.generaltable tbody tr:nth-of-type(odd) > th,
.generaltable tbody tr:nth-of-type(odd) > td,
.table-striped tbody tr:nth-of-type(odd),
.table-striped tbody tr:nth-of-type(odd) > th,
.table-striped tbody tr:nth-of-type(odd) > td {
  background-color: var(--scele-bg) !important;
  color: var(--scele-text) !important;
}

.generaltable tbody tr:nth-of-type(even),
.generaltable tbody tr:nth-of-type(even) > th,
.generaltable tbody tr:nth-of-type(even) > td,
.table-striped tbody tr:nth-of-type(even),
.table-striped tbody tr:nth-of-type(even) > th,
.table-striped tbody tr:nth-of-type(even) > td,
.submissionstatustable td,
.submissionstatustable th,
.submissionstatustable td.submissionnotgraded,
.submissionstatustable td.submissionstatus,
.generaltable td.cell,
.generaltable th.cell {
  background-color: var(--scele-surface) !important;
  color: var(--scele-text) !important;
}

/* Moodle assignment semantic status cells & Bootstrap alerts */
td.submissionstatussubmitted,
td.submissiongraded,
td.earlysubmission,
.submissionstatustable td.submissionstatussubmitted,
.submissionstatustable td.submissiongraded,
.submissionstatustable td.earlysubmission,
.alert-success,
.table-success,
.table-success > th,
.table-success > td {
  background-color: var(--scele-success-bg) !important;
  color: var(--scele-text) !important;
}

td.latesubmission,
td.overdue,
.submissionstatustable td.latesubmission,
.submissionstatustable td.overdue,
.alert-danger,
.table-danger,
.table-danger > th,
.table-danger > td {
  background-color: var(--scele-danger-bg) !important;
  color: var(--scele-text) !important;
}

td.submissionstatusdraft,
.submissionstatustable td.submissionstatusdraft,
.alert-warning,
.table-warning,
.table-warning > th,
.table-warning > td {
  background-color: var(--scele-warn-bg) !important;
  color: var(--scele-text) !important;
}

.alert-info,
.table-info,
.table-info > th,
.table-info > td {
  background-color: var(--scele-info-bg) !important;
  color: var(--scele-text) !important;
}

input,
textarea,
select,
.form-control,
.custom-select,
.simplesearchform .form-control {
  background-color: var(--scele-bg) !important;
  color: var(--scele-text) !important;
  border-color: var(--scele-border) !important;
}

.btn-secondary,
.btn-light,
.btn-outline-secondary,
.page-link {
  background-color: var(--scele-surface) !important;
  color: var(--scele-text) !important;
  border-color: var(--scele-border) !important;
}

.btn-primary {
  background-color: var(--scele-accent) !important;
  border-color: var(--scele-accent) !important;
  color: var(--scele-bg) !important;
}

.dropdown-item:hover,
.list-group-item-action:hover,
.nav-link:hover {
  background-color: var(--scele-bg) !important;
}

/* File Manager, File Upload, Drag-and-Drop & Moodle File Picker Dialogs */
.filemanager,
.filemanager-container,
.fm-content-wrapper,
.filemanager-toolbar,
.fp-navbar,
.fp-content,
.fp-iconview,
.fp-listview,
.fp-tableview,
.fp-pathbar,
.fp-repo-area,
.fp-repo-items,
.fp-upload-form,
.fp-formset,
.fp-select,
.fp-login-form,
.fp-filename-field,
.fp-filename,
.fp-file,
.fp-thumbnail,
.dndupload-message,
.dndupload-target,
.dndupload-progressbars,
.moodle-dialogue-base .moodle-dialogue-wrap,
.moodle-dialogue-base .moodle-dialogue-hd,
.moodle-dialogue-base .moodle-dialogue-bd,
.moodle-dialogue-base .moodle-dialogue-ft,
.moodle-dialogue-base .moodle-dialogue-content,
.yui3-datatable-table,
.yui3-datatable-header,
.yui3-datatable-cell,
.yui3-datatable-even .yui3-datatable-cell,
.yui3-datatable-odd .yui3-datatable-cell {
  background-color: var(--scele-surface) !important;
  background-image: none !important;
  color: var(--scele-text) !important;
  border-color: var(--scele-border) !important;
}

.filemanager-container,
.fp-content,
.dndupload-target,
.yui3-datatable-odd .yui3-datatable-cell {
  background-color: var(--scele-bg) !important;
}

.fp-repo.active,
.fp-repo:hover,
.fp-file:hover,
.fp-filename-field:hover {
  background-color: var(--scele-bg) !important;
}

.moodle-dialogue-base .moodle-dialogue-wrap .moodle-dialogue-hd.yui3-widget-hd {
  background: var(--scele-surface) !important;
  color: var(--scele-text) !important;
  border-bottom: 1px solid var(--scele-border) !important;
}

.dndupload-arrow {
  filter: ${dark ? 'invert(0.85) opacity(0.6)' : 'none'} !important;
}

/* Atto & TinyMCE submission text editors */
.editor_atto_wrap,
.editor_atto_toolbar,
.editor_atto_content_wrap,
.editor_atto_content,
.tox-tinymce,
.tox .tox-editor-header,
.tox .tox-toolbar,
.tox .tox-toolbar__primary,
.tox .tox-menubar,
.tox .tox-statusbar,
.tox .tox-edit-area {
  background-color: var(--scele-surface) !important;
  color: var(--scele-text) !important;
  border-color: var(--scele-border) !important;
}

.editor_atto_content {
  background-color: var(--scele-bg) !important;
}

.editor_atto_toolbar button,
.tox .tox-tbtn,
.tox .tox-mbtn {
  color: var(--scele-text) !important;
}

.editor_atto_toolbar button .icon,
.tox .tox-tbtn svg {
  fill: var(--scele-text) !important;
  color: var(--scele-text) !important;
}

/* Quiz question boxes & navigation buttons */
.que .formulation,
.que .info,
.que .outcome,
.que .comment,
.que .history,
.path-mod-quiz .qn_buttons .qnbutton,
.path-mod-quiz #mod_quiz_navblock .qnbutton,
.qnbutton {
  background-color: var(--scele-surface) !important;
  background-image: none !important;
  color: var(--scele-text) !important;
  border-color: var(--scele-border) !important;
}

.que .formulation {
  background-color: var(--scele-bg) !important;
}

.qnbutton .trafficlight,
.qnbutton .thispageholder {
  border-color: var(--scele-border) !important;
}

.qnbutton.thispage .thispageholder {
  border-color: var(--scele-accent) !important;
}

.qnbutton.answersaved .trafficlight,
.qnbutton.complete .trafficlight {
  background-color: var(--scele-success-bg) !important;
}

/* Calendar tables & Popovers */
.popover-header,
.popover-body,
.calendartable,
.maincalendar .calendarmonth td,
.maincalendar .calendarmonth th {
  background-color: var(--scele-surface) !important;
  color: var(--scele-text) !important;
  border-color: var(--scele-border) !important;
}

.maincalendar .calendarmonth td.today {
  background-color: var(--scele-info-bg) !important;
}
`;
}

let injectedStyle: HTMLStyleElement | null = null;

function applyTheme(theme: SceleThemeConfig | undefined): void {
  if (!theme?.enabled) {
    injectedStyle?.remove();
    injectedStyle = null;
    const existing = document.getElementById(STYLE_ID);
    if (existing instanceof HTMLStyleElement) {
      existing.remove();
    }
    return;
  }

  const css = buildThemeCss(theme);
  if (injectedStyle && injectedStyle.isConnected) {
    injectedStyle.textContent = css;
    return;
  }

  const existing = document.getElementById(STYLE_ID);
  if (existing instanceof HTMLStyleElement) {
    existing.textContent = css;
    injectedStyle = existing;
    return;
  }

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);
  injectedStyle = style;
}

// Initial load as early as possible (document_start)
chrome.storage.local.get('settings', (res) => {
  const settings = res.settings as Partial<AppSettings> | undefined;
  applyTheme(settings?.sceleTheme);
});

// Live updates whenever the user adjusts colors in the extension
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.settings) return;
  const nextSettings = changes.settings.newValue as Partial<AppSettings> | undefined;
  applyTheme(nextSettings?.sceleTheme);
});
