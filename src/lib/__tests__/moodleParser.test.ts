import { describe, expect, it } from 'vitest';
import {
  cleanText,
  extractSesskey,
  isAuthRequiredResponse,
  parseAssignmentDetailHtml,
  parseCalendarAjaxEvents,
  parseUpcomingCalendarHtml,
  sanitizeSceleUrl,
} from '../moodleParser';

describe('moodleParser', () => {
  it('cleans text and strips angle brackets', () => {
    expect(cleanText('  Lab 01   <b>Intro</b>  ')).toBe('Lab 01 bIntro/b');
  });

  it('sanitizes URLs to only allow https://scele.cs.ui.ac.id', () => {
    expect(sanitizeSceleUrl('/mod/assign/view.php?id=123')).toBe(
      'https://scele.cs.ui.ac.id/mod/assign/view.php?id=123'
    );
    expect(sanitizeSceleUrl('https://scele.cs.ui.ac.id/my/')).toBe(
      'https://scele.cs.ui.ac.id/my/'
    );
    expect(sanitizeSceleUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeSceleUrl('https://evil.example.com/mod/assign/view.php?id=1')).toBeNull();
  });

  it('detects SSO and Moodle login redirects', () => {
    expect(
      isAuthRequiredResponse('https://sso.ui.ac.id/cas/login?service=...', '<html></html>')
    ).toBe(true);
    expect(
      isAuthRequiredResponse('https://scele.cs.ui.ac.id/my/', '<div id="page">ok</div>')
    ).toBe(false);
  });

  it('extracts sesskey from Moodle M.cfg', () => {
    const html = `<script>M.cfg = {"wwwroot":"https://scele.cs.ui.ac.id","sesskey":"abc123XYZ"};</script>`;
    expect(extractSesskey(html)).toBe('abc123XYZ');
  });

  it('parses Moodle calendar AJAX events for assignments only', () => {
    const payload = [
      {
        error: false,
        data: {
          events: [
            {
              id: 1,
              name: 'TP 1 <script>xss</script>',
              modulename: 'assign',
              timesort: 1735689600,
              url: 'https://scele.cs.ui.ac.id/mod/assign/view.php?id=4455',
              course: { fullname: 'Dasar-Dasar Pemrograman 1' },
            },
            {
              id: 2,
              name: 'Quiz 1',
              modulename: 'quiz',
              timesort: 1735689600,
              url: 'https://scele.cs.ui.ac.id/mod/quiz/view.php?id=9999',
              course: { fullname: 'DDP 1' },
            },
          ],
        },
      },
    ];

    const events = parseCalendarAjaxEvents(payload);
    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({
      id: '4455',
      title: 'TP 1 scriptxss/script',
      courseName: 'Dasar-Dasar Pemrograman 1',
      dueAt: 1735689600 * 1000,
      url: 'https://scele.cs.ui.ac.id/mod/assign/view.php?id=4455',
    });
  });

  it('parses upcoming calendar HTML fallback', () => {
    const html = `
      <div class="event" data-type="event" data-event-timestart="1735689600">
        <a href="https://scele.cs.ui.ac.id/mod/assign/view.php?id=7788">Homework 2</a>
        <a href="https://scele.cs.ui.ac.id/course/view.php?id=10">OS 2026</a>
      </div>
    `;
    const events = parseUpcomingCalendarHtml(html);
    expect(events).toHaveLength(1);
    expect(events[0].id).toBe('7788');
    expect(events[0].title).toBe('Homework 2');
    expect(events[0].courseName).toBe('OS 2026');
  });

  it('parses assignment detail submission status (submitted, draft, not_submitted)', () => {
    const submittedHtml = `
      <div class="page-header-headings"><h1>Lab 3</h1></div>
      <table class="generaltable">
        <tr><th>Submission status</th><td>Submitted for grading</td></tr>
      </table>
    `;
    expect(parseAssignmentDetailHtml(submittedHtml).submissionStatus).toBe('submitted');

    const draftHtml = `
      <table class="generaltable">
        <tr><th>Submission status</th><td>Draft (not submitted)</td></tr>
      </table>
    `;
    expect(parseAssignmentDetailHtml(draftHtml).submissionStatus).toBe('draft');

    const notSubmittedHtml = `
      <table class="generaltable">
        <tr><th>Submission status</th><td>No attempt</td></tr>
      </table>
    `;
    expect(parseAssignmentDetailHtml(notSubmittedHtml).submissionStatus).toBe('not_submitted');
  });
});
