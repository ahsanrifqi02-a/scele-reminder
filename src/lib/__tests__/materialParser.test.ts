import { describe, expect, it } from 'vitest';
import {
  extractEmbeddedPdfUrl,
  extractFilenameFromContentDisposition,
  parseCourseMaterialsHtml,
  parseFolderPagePdfsHtml,
  sanitizeFilename,
  sanitizeFolderName,
} from '../materialParser';

describe('materialParser', () => {
  it('sanitizes filenames and folder names for Windows/macOS paths', () => {
    expect(sanitizeFilename('Week 04: Memory / Paging?.pdf')).toBe(
      'Week 04 Memory Paging.pdf'
    );
    expect(sanitizeFilename('Lecture%2002%20Slides')).toBe('Lecture 02 Slides.pdf');
    expect(sanitizeFilename('   ...  ', 'fallback')).toBe('fallback.pdf');
    expect(sanitizeFolderName('Week 1: Intro & Setup...')).toBe('Week 1 Intro & Setup');
    expect(sanitizeFilename('CON.pdf')).toBe('_CON.pdf');
    expect(sanitizeFilename('nul')).toBe('_nul.pdf');
    expect(sanitizeFolderName('..', 'General')).toBe('General');
    expect(sanitizeFolderName('PRN')).toBe('_PRN');
  });

  it('parses mod/resource PDFs, skips non-PDF icons, collects mod/folder, and captures direct pluginfile PDFs', () => {
    const html = `
      <ul class="topics">
        <li id="section-1" class="section main">
          <h3 class="sectionname">Week 1 - Introduction</h3>
          <div class="summary">
            <a href="https://scele.cs.ui.ac.id/pluginfile.php/123/course/section/1/Syllabus%202026.pdf">Course Syllabus</a>
            <a href="https://evil.example.com/pluginfile.php/123/malware.pdf">External PDF</a>
          </div>
          <ul class="section img-text">
            <li class="activity resource modtype_resource">
              <img src="https://scele.cs.ui.ac.id/theme/image.php/boost/core/1/f/pdf-24" alt="PDF" />
              <a href="https://scele.cs.ui.ac.id/mod/resource/view.php?id=9001">Slide 01 - Overview File</a>
            </li>
            <li class="activity resource modtype_resource">
              <img src="https://scele.cs.ui.ac.id/theme/image.php/boost/core/1/f/powerpoint-24" alt="PowerPoint" />
              <a href="https://scele.cs.ui.ac.id/mod/resource/view.php?id=9002">Deck.pptx File</a>
            </li>
            <li class="activity folder modtype_folder">
              <a href="https://scele.cs.ui.ac.id/mod/folder/view.php?id=9050">Lab Handouts Folder</a>
            </li>
          </ul>
        </li>
      </ul>
    `;

    const res = parseCourseMaterialsHtml(html, '4230');

    expect(res.folders).toHaveLength(1);
    expect(res.folders[0]).toMatchObject({
      id: '9050',
      title: 'Lab Handouts',
      sectionName: 'Week 1 - Introduction',
    });

    expect(res.candidates).toHaveLength(2);
    expect(res.candidates[0]).toMatchObject({
      key: '4230:url:/pluginfile.php/123/course/section/1/syllabus%202026.pdf',
      suggestedFilename: 'Syllabus 2026.pdf',
      sectionName: 'Week 1 - Introduction',
      sourceType: 'direct_pdf',
      isCertainPdf: true,
    });
    expect(res.candidates[1]).toMatchObject({
      key: '4230:res:9001',
      title: 'Slide 01 - Overview',
      suggestedFilename: 'Slide 01 - Overview.pdf',
      sectionName: 'Week 1 - Introduction',
      sourceType: 'resource',
      isCertainPdf: true,
    });
  });

  it('parses PDFs inside a mod/folder page and ignores non-PDF or external links', () => {
    const folderHtml = `
      <div id="region-main">
        <a href="https://scele.cs.ui.ac.id/pluginfile.php/55/mod_folder/content/0/Lab1.pdf?forcedownload=1">Lab1.pdf</a>
        <a href="https://scele.cs.ui.ac.id/pluginfile.php/55/mod_folder/content/0/notes.txt">notes.txt</a>
        <a href="https://other.site/pluginfile.php/55/evil.pdf">evil.pdf</a>
      </div>
    `;

    const items = parseFolderPagePdfsHtml(folderHtml, '4230', 'Week 2', 'Labs');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      key: '4230:url:/pluginfile.php/55/mod_folder/content/0/lab1.pdf',
      suggestedFilename: 'Lab1.pdf',
      sectionName: 'Week 2',
      sourceType: 'folder_pdf',
      isCertainPdf: true,
    });
  });

  it('extracts embedded PDF URL from Moodle HTML resource wrappers', () => {
    const objectHtml = `<object data="https://scele.cs.ui.ac.id/pluginfile.php/77/mod_resource/content/1/Chap1.pdf" type="application/pdf"></object>`;
    expect(extractEmbeddedPdfUrl(objectHtml)).toBe(
      'https://scele.cs.ui.ac.id/pluginfile.php/77/mod_resource/content/1/Chap1.pdf'
    );

    const workaroundHtml = `<div class="resourceworkaround">Click <a href="/pluginfile.php/77/mod_resource/content/1/Chap2.pdf">here</a></div>`;
    expect(extractEmbeddedPdfUrl(workaroundHtml)).toBe(
      'https://scele.cs.ui.ac.id/pluginfile.php/77/mod_resource/content/1/Chap2.pdf'
    );
  });

  it('extracts filename from Content-Disposition headers', () => {
    expect(
      extractFilenameFromContentDisposition('inline; filename="Week 3 - Threads.pdf"')
    ).toBe('Week 3 - Threads.pdf');
    expect(
      extractFilenameFromContentDisposition(
        "attachment; filename*=UTF-8''Materi%20Kuliah%2004.pdf"
      )
    ).toBe('Materi Kuliah 04.pdf');
  });
});
