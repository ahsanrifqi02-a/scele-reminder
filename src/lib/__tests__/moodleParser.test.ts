import { describe, expect, it } from 'vitest';
import {
  cleanAssignmentTitle,
  cleanText,
  extractSesskey,
  isAuthRequiredResponse,
  parseAssignmentDetailHtml,
  parseCalendarAjaxEvents,
  parseCourseAssignmentsIndexHtml,
  parseMoodleDate,
  parseUpcomingCalendarHtml,
  sanitizeSceleUrl,
} from '../moodleParser';

describe('moodleParser', () => {
  it('cleans text, strips angle brackets, and removes Moodle "is due" suffix', () => {
    expect(cleanText('  Lab 01   <b>Intro</b>  ')).toBe('Lab 01 bIntro/b');
    expect(cleanAssignmentTitle('TP 3 - Graph is due')).toBe('TP 3 - Graph');
  });

  it('parses English and Indonesian Moodle date strings including WIB and dot times', () => {
    expect(parseMoodleDate('Friday, 4 December 2026, 11:55 PM')).toBeGreaterThan(0);
    expect(parseMoodleDate('Jumat, 4 Desember 2026, 23:55')).toBeGreaterThan(0);
    expect(parseMoodleDate('Selasa, 15 Des 2026, 23.55 WIB')).toBeGreaterThan(0);
    expect(parseMoodleDate('-')).toBeUndefined();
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

  it('parses Moodle calendar AJAX events for assignments and quiz closes (skipping quiz opens)', () => {
    const payload = [
      {
        error: false,
        data: {
          events: [
            {
              id: 1,
              name: 'TP 1 <script>xss</script> is due',
              modulename: 'assign',
              eventtype: 'due',
              timesort: 1735689600,
              url: 'https://scele.cs.ui.ac.id/mod/assign/view.php?id=4455',
              course: { fullname: 'Dasar-Dasar Pemrograman 1' },
            },
            {
              id: 2,
              name: 'Checkpoint 12: Hash Table opens',
              modulename: 'quiz',
              eventtype: 'open',
              timesort: 1735600000,
              url: 'https://scele.cs.ui.ac.id/mod/quiz/view.php?id=9999',
              course: { fullname: 'Struktur Data & Algoritma' },
            },
            {
              id: 3,
              name: 'Checkpoint 12: Hash Table closes',
              modulename: 'quiz',
              eventtype: 'close',
              timesort: 1735689600,
              url: 'https://scele.cs.ui.ac.id/mod/quiz/view.php?id=9999',
              course: { fullname: 'Struktur Data & Algoritma' },
            },
          ],
        },
      },
    ];

    const events = parseCalendarAjaxEvents(payload);
    expect(events).toHaveLength(2);
    expect(events[0]).toEqual({
      id: '4455',
      title: 'TP 1 scriptxss/script',
      courseName: 'Dasar-Dasar Pemrograman 1',
      dueAt: 1735689600 * 1000,
      url: 'https://scele.cs.ui.ac.id/mod/assign/view.php?id=4455',
    });
    expect(events[1]).toEqual({
      id: '9999',
      title: 'Checkpoint 12: Hash Table',
      courseName: 'Struktur Data & Algoritma',
      dueAt: 1735689600 * 1000,
      url: 'https://scele.cs.ui.ac.id/mod/quiz/view.php?id=9999',
    });
  });

  it('parses upcoming calendar HTML fallback', () => {
    const html = `
      <div class="event" data-type="event" data-event-timestart="1735689600">
        <a href="https://scele.cs.ui.ac.id/mod/assign/view.php?id=7788">Homework 2 is due</a>
        <a href="https://scele.cs.ui.ac.id/course/view.php?id=10">OS 2026</a>
      </div>
    `;
    const events = parseUpcomingCalendarHtml(html);
    expect(events).toHaveLength(1);
    expect(events[0].id).toBe('7788');
    expect(events[0].title).toBe('Homework 2');
    expect(events[0].courseName).toBe('OS 2026');
  });

  it('distinguishes assignment title (#region-main h2) from course heading (.page-header-headings h1) and parses Moodle 4.x activity-dates', () => {
    const moodle4Html = `
      <div class="page-header-headings"><h1>Struktur Data dan Algoritma (SDA) - 2026</h1></div>
      <div id="region-main">
        <h2>TP 3 - AVL Tree &amp; Heap</h2>
        <div data-region="activity-dates" class="activity-dates">
          <div><strong>Opened:</strong> Monday, 1 December 2026, 12:00 AM</div>
          <div><strong>Due:</strong> Friday, 18 December 2026, 11:55 PM</div>
        </div>
        <table class="generaltable">
          <tr><th>Submission status</th><td>No attempt</td></tr>
        </table>
      </div>
    `;
    const parsed = parseAssignmentDetailHtml(moodle4Html);
    expect(parsed.title).toBe('TP 3 - AVL Tree & Heap');
    expect(parsed.courseName).toBe('Struktur Data dan Algoritma (SDA) - 2026');
    expect(parsed.dueAt).toBeGreaterThan(0);
    expect(parsed.submissionStatus).toBe('not_submitted');
  });

  it('parses all course assignments from /mod/assign/index.php', () => {
    const indexHtml = `
      <div class="page-header-headings"><h1>Struktur Data dan Algoritma (SDA)</h1></div>
      <table class="generaltable">
        <thead>
          <tr><th>Topic</th><th>Assignments</th><th>Due date</th><th>Submissions</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>Week 10</td>
            <td><a href="https://scele.cs.ui.ac.id/mod/assign/view.php?id=9001">Lab 7 - Graph</a></td>
            <td>Friday, 18 December 2026, 11:55 PM</td>
            <td>No submission</td>
          </tr>
          <tr>
            <td>Week 12</td>
            <td><a href="https://scele.cs.ui.ac.id/mod/assign/view.php?id=9002">TP 4 - Shortest Path</a></td>
            <td>Jumat, 25 Desember 2026, 23:55</td>
            <td>Submitted for grading</td>
          </tr>
        </tbody>
      </table>
    `;
    const list = parseCourseAssignmentsIndexHtml(indexHtml, 'SDA');
    expect(list).toHaveLength(2);
    expect(list[0].title).toBe('Lab 7 - Graph');
    expect(list[0].courseName).toBe('Struktur Data dan Algoritma (SDA)');
    expect(list[0].submissionStatus).toBe('not_submitted');
    expect(list[1].title).toBe('TP 4 - Shortest Path');
    expect(list[1].submissionStatus).toBe('submitted');
  });

  it('parses assignment detail submission status (submitted, draft, not_submitted)', () => {
    const submittedHtml = `
      <div id="region-main"><h2>Lab 3</h2></div>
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
  });

  it('parses Moodle Quiz detail pages (Closes date and Finished/Not attempted status)', () => {
    const openQuizHtml = `
      <div class="page-header-headings"><h1>Struktur Data &amp; Algoritma</h1></div>
      <div id="region-main">
        <h2>Checkpoint 12: Hash Table</h2>
        <div data-region="activity-dates">
          <div><strong>Opened:</strong> Tuesday, 1 December 2026, 6:00 PM</div>
          <div><strong>Closes:</strong> Monday, 7 December 2026, 11:59 PM</div>
        </div>
        <div class="quizattempt"><button>Attempt quiz</button></div>
      </div>
    `;
    const openParsed = parseAssignmentDetailHtml(openQuizHtml);
    expect(openParsed.title).toBe('Checkpoint 12: Hash Table');
    expect(openParsed.dueAt).toBeGreaterThan(0);
    expect(openParsed.submissionStatus).toBe('not_submitted');

    const finishedQuizHtml = `
      <div id="region-main">
        <h2>Checkpoint 12: Hash Table</h2>
        <table class="quizattemptsummary">
          <tr><td>1</td><td>Finished</td><td>100</td></tr>
        </table>
      </div>
    `;
    expect(parseAssignmentDetailHtml(finishedQuizHtml).submissionStatus).toBe('submitted');
  });
});
