// src/services/transcriptStorage/services/ExportService.js
const { Document, Paragraph, TextRun, HeadingLevel, Packer } = require('docx');
const { formatTime } = require('../utils/timeFormatter');

/**
 * Service for exporting transcripts in various formats
 */
class ExportService {
  constructor(sessionRepository, segmentRepository) {
    this.sessionRepository = sessionRepository;
    this.segmentRepository = segmentRepository;
  }

  /**
   * Export transcript as plain text
   * @param {string} sessionId - Session identifier
   * @returns {string} Text export
   */
  exportAsText(sessionId) {
    const session = this.sessionRepository.getSession(sessionId);
    const transcript = this.segmentRepository.getFullTranscript(sessionId, true, formatTime);

    const header = session ? `
Session: ${sessionId}
Start Time: ${new Date(session.startTime).toLocaleString()}
Duration: ${formatTime(session.duration || 0)}
Segments: ${session.segmentCount || 0}
Words: ${session.wordCount || 0}

--- Transcript ---

` : '';

    return header + transcript;
  }

  /**
   * Export transcript as markdown
   * @param {string} sessionId - Session identifier
   * @returns {string} Markdown export
   */
  exportAsMarkdown(sessionId) {
    const session = this.sessionRepository.getSession(sessionId);
    const segments = this.segmentRepository.getSegmentsBySession(sessionId);

    let md = `# Transcript: ${sessionId}\n\n`;

    if (session) {
      md += `**Start Time:** ${new Date(session.startTime).toLocaleString()}\n`;
      md += `**Duration:** ${formatTime(session.duration || 0)}\n`;
      md += `**Segments:** ${session.segmentCount || 0}\n`;
      md += `**Words:** ${session.wordCount || 0}\n\n`;
    }

    md += `---\n\n## Transcript\n\n`;

    segments.forEach(seg => {
      const startTime = seg.startMs ? formatTime(seg.startMs) : '--:--';
      const endTime = seg.endMs ? formatTime(seg.endMs) : '--:--';
      md += `**[${startTime} - ${endTime}]** ${seg.text}\n\n`;
    });

    return md;
  }

  /**
   * Export transcript as JSON
   * @param {string} sessionId - Session identifier
   * @returns {string} JSON export
   */
  exportAsJSON(sessionId) {
    const session = this.sessionRepository.getSession(sessionId);
    const segments = this.segmentRepository.getSegmentsBySession(sessionId);

    return JSON.stringify({
      session,
      segments: segments.map(seg => ({
        id: seg.id,
        text: seg.text,
        startMs: seg.startMs,
        endMs: seg.endMs,
        timestamp: seg.timestamp,
        confidence: seg.confidence
      }))
    }, null, 2);
  }

  /**
   * Export transcript as DOCX
   * @param {string} sessionId - Session identifier
   * @returns {Promise<Buffer>} DOCX file buffer
   */
  async exportAsDOCX(sessionId) {
    const session = this.sessionRepository.getSession(sessionId);
    const segments = this.segmentRepository.getSegmentsBySession(sessionId);

    // Build document sections
    const children = [];

    // Title
    children.push(
      new Paragraph({
        text: `Transcript: ${sessionId}`,
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 200 }
      })
    );

    // Metadata section
    if (session) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: 'Start Time: ', bold: true }),
            new TextRun(new Date(session.startTime).toLocaleString())
          ],
          spacing: { after: 100 }
        }),
        new Paragraph({
          children: [
            new TextRun({ text: 'Duration: ', bold: true }),
            new TextRun(formatTime(session.duration || 0))
          ],
          spacing: { after: 100 }
        }),
        new Paragraph({
          children: [
            new TextRun({ text: 'Segments: ', bold: true }),
            new TextRun(String(session.segmentCount || 0))
          ],
          spacing: { after: 100 }
        }),
        new Paragraph({
          children: [
            new TextRun({ text: 'Words: ', bold: true }),
            new TextRun(String(session.wordCount || 0))
          ],
          spacing: { after: 300 }
        })
      );
    }

    // Transcript heading
    children.push(
      new Paragraph({
        text: 'Transcript',
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 200 }
      })
    );

    // Add each segment with timestamp
    segments.forEach(seg => {
      const startTime = seg.startMs ? formatTime(seg.startMs) : '--:--';
      const endTime = seg.endMs ? formatTime(seg.endMs) : '--:--';

      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `[${startTime} - ${endTime}] `, bold: true, color: '666666' }),
            new TextRun(seg.text)
          ],
          spacing: { after: 150 }
        })
      );
    });

    // Create document
    const doc = new Document({
      sections: [{
        properties: {},
        children: children
      }]
    });

    // Generate buffer
    const buffer = await Packer.toBuffer(doc);
    return buffer;
  }
}

module.exports = ExportService;
