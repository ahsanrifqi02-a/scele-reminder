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

  return `
:root {
  color-scheme: ${dark ? 'dark' : 'light'};
  --scele-bg: ${bg};
  --scele-surface: ${surface};
  --scele-text: ${text};
  --scele-accent: ${accent};
  --scele-border: ${border};
  --scele-muted: ${muted};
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
.table-striped tbody tr:nth-of-type(odd) {
  background-color: var(--scele-bg) !important;
}

.generaltable tbody tr:nth-of-type(even),
.table-striped tbody tr:nth-of-type(even) {
  background-color: var(--scele-surface) !important;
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
`;
}

function applyTheme(theme: SceleThemeConfig | undefined): void {
  const existing = document.getElementById(STYLE_ID);
  if (!theme?.enabled) {
    existing?.remove();
    return;
  }

  const css = buildThemeCss(theme);
  if (existing) {
    existing.textContent = css;
    return;
  }

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);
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
