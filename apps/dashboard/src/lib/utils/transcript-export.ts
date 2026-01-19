import { jsPDF } from "jspdf";
import { format, parseISO } from "date-fns";
import type { TranscriptionRecord } from "@/lib/dashboard/provider";
import { trackEvent } from "@/lib/analytics/tracker";
import { EVENTS } from "@/lib/analytics/events";

/**
 * Extract the full transcript text from a transcription record
 * Priority: segments (cleaned) → fullText → content
 */
function getTranscriptText(record: TranscriptionRecord): string {
  // First try to get text from segments (this is the cleaned version)
  if (record.segments && record.segments.length > 0) {
    return record.segments
      .map(segment => segment.text?.trim())
      .filter(Boolean)
      .join(" ");
  }

  // Fallback to fullText or content
  return record.fullText || record.content || "";
}

/**
 * Sanitize filename to remove invalid characters
 */
function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[^a-z0-9_\-]/gi, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

/**
 * Get formatted date string from createdAt
 */
function getFormattedDate(createdAt: string | number): string {
  try {
    if (typeof createdAt === 'number') {
      return format(new Date(createdAt), "EEEE, MMMM d, yyyy 'at' h:mm a");
    }
    return format(parseISO(createdAt), "EEEE, MMMM d, yyyy 'at' h:mm a");
  } catch {
    return "Unknown date";
  }
}

/**
 * Format duration in minutes to readable string
 */
function formatDuration(minutes: number): string {
  if (!minutes) return "—";
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs} hr${hrs > 1 ? "s" : ""}`;
  return `${hrs} hr ${mins} min`;
}

/**
 * Split text into paragraphs for better formatting
 */
function splitIntoParagraphs(text: string, wordsPerParagraph: number = 90): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];

  const words = cleaned.split(" ");
  const paragraphs: string[] = [];
  let current: string[] = [];

  for (const word of words) {
    current.push(word);
    if (current.length >= wordsPerParagraph) {
      paragraphs.push(current.join(" "));
      current = [];
    }
  }

  if (current.length) {
    paragraphs.push(current.join(" "));
  }

  return paragraphs;
}

/**
 * Download transcript as plain text file
 */
export async function downloadAsText(
  record: TranscriptionRecord,
  classCode?: string
): Promise<void> {
  const text = getTranscriptText(record);
  const date = getFormattedDate(record.createdAt);
  const duration = formatDuration(record.durationMinutes);
  const wordCount = new Intl.NumberFormat("en-US").format(record.wordCount);

  // Build the text content with metadata header
  let content = `${record.title}\n`;
  content += `${"=".repeat(record.title.length)}\n\n`;
  content += `Captured: ${date}\n`;
  if (classCode) {
    content += `Class: ${classCode}\n`;
  }
  content += `Duration: ${duration}\n`;
  content += `Words: ${wordCount}\n`;
  content += `\n${"=".repeat(50)}\n\n`;

  // Add the transcript text
  if (text) {
    content += text;
  } else {
    content += "No transcript content available.";
  }

  // Create and download the file
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${sanitizeFilename(record.title)}-transcript.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Download transcript as DOCX file
 */
export async function downloadAsDocx(
  record: TranscriptionRecord,
  classCode?: string
): Promise<void> {
  // Dynamic import to avoid SSR bundling issues
  const { Document, Paragraph, TextRun, HeadingLevel, AlignmentType, Packer } = await import("docx");

  const text = getTranscriptText(record);
  const date = getFormattedDate(record.createdAt);
  const duration = formatDuration(record.durationMinutes);
  const wordCount = new Intl.NumberFormat("en-US").format(record.wordCount);
  const paragraphs = splitIntoParagraphs(text);

  // Build document sections
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const children: any[] = [];

  // Title
  children.push(
    new Paragraph({
      text: record.title,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 200 },
    })
  );

  // Metadata
  const metadataLines = [
    `Captured: ${date}`,
    ...(classCode ? [`Class: ${classCode}`] : []),
    `Duration: ${duration}`,
    `Words: ${wordCount}`,
  ];

  metadataLines.forEach(line => {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: line, size: 20, color: "666666" })],
        spacing: { after: 100 },
      })
    );
  });

  // Separator
  children.push(
    new Paragraph({
      spacing: { before: 200, after: 400 },
      border: {
        bottom: {
          color: "CCCCCC",
          space: 1,
          style: "single",
          size: 6,
        },
      },
    })
  );

  // Transcript content
  if (paragraphs.length > 0) {
    paragraphs.forEach(para => {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: para, size: 22 })],
          spacing: { after: 240 },
          alignment: AlignmentType.JUSTIFIED,
        })
      );
    });
  } else {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: "No transcript content available.",
            italics: true,
            color: "999999",
          }),
        ],
      })
    );
  }

  // Create document
  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  // Generate and download
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${sanitizeFilename(record.title)}-transcript.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  // Track export event
  trackEvent(EVENTS.TRANSCRIPTION_EXPORTED, {
    session_id: record.id,
    format: 'docx',
    segment_count: record.segments?.length,
  });
}

/**
 * Download transcript as PDF file
 */
export async function downloadAsPdf(
  record: TranscriptionRecord,
  classCode?: string
): Promise<void> {
  const text = getTranscriptText(record);
  const date = getFormattedDate(record.createdAt);
  const duration = formatDuration(record.durationMinutes);
  const wordCount = new Intl.NumberFormat("en-US").format(record.wordCount);
  const paragraphs = splitIntoParagraphs(text);

  // Create PDF document
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const maxWidth = pageWidth - margin * 2;
  let yPosition = margin;

  // Helper to add new page if needed
  const checkPageBreak = (requiredSpace: number) => {
    if (yPosition + requiredSpace > pageHeight - margin) {
      doc.addPage();
      yPosition = margin;
      return true;
    }
    return false;
  };

  // Title
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  const titleLines = doc.splitTextToSize(record.title, maxWidth);
  titleLines.forEach((line: string) => {
    checkPageBreak(10);
    doc.text(line, margin, yPosition);
    yPosition += 10;
  });
  yPosition += 5;

  // Metadata
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 100, 100);

  const metadataLines = [
    `Captured: ${date}`,
    ...(classCode ? [`Class: ${classCode}`] : []),
    `Duration: ${duration}`,
    `Words: ${wordCount}`,
  ];

  metadataLines.forEach(line => {
    checkPageBreak(6);
    doc.text(line, margin, yPosition);
    yPosition += 6;
  });

  // Separator line
  yPosition += 5;
  checkPageBreak(5);
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, yPosition, pageWidth - margin, yPosition);
  yPosition += 10;

  // Transcript content
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "normal");

  if (paragraphs.length > 0) {
    paragraphs.forEach((para, index) => {
      const lines = doc.splitTextToSize(para, maxWidth);

      // Check if we need a new page for this paragraph
      const paragraphHeight = lines.length * 6 + 5;
      checkPageBreak(paragraphHeight);

      lines.forEach((line: string) => {
        doc.text(line, margin, yPosition, { align: "justify", maxWidth });
        yPosition += 6;
      });

      // Add space between paragraphs
      if (index < paragraphs.length - 1) {
        yPosition += 5;
      }
    });
  } else {
    checkPageBreak(10);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(150, 150, 150);
    doc.text("No transcript content available.", margin, yPosition);
  }

  // Save the PDF
  doc.save(`${sanitizeFilename(record.title)}-transcript.pdf`);

  // Track export event
  trackEvent(EVENTS.TRANSCRIPTION_EXPORTED, {
    session_id: record.id,
    format: 'pdf',
    segment_count: record.segments?.length,
  });
}
