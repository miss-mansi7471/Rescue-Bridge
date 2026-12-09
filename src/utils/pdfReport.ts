import { jsPDF } from 'jspdf';
import type { IncidentRecord } from '../types/incident';
import { formatFullDate, isValidCoordinatePair } from './incidentLogic';

export function downloadIncidentPdf(incident: IncidentRecord): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 48;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 52) {
      doc.addPage();
      y = 48;
    }
  };

  const addSectionHeading = (title: string) => {
    ensureSpace(34);
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 27, 75);
    doc.text(title.toUpperCase(), margin, y);
    y += 5;
    doc.setDrawColor(216, 208, 240);
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const addParagraph = (text: string, fontSize = 10, color: [number, number, number] = [30, 41, 59]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(15);
      doc.text(line, margin, y);
      y += 14;
    }
    y += 4;
  };

  const addBulletList = (items: string[], emptyFallback: string) => {
    if (items.length === 0) {
      addParagraph(emptyFallback, 10, [100, 116, 139]);
      return;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    for (const item of items) {
      const lines = doc.splitTextToSize(`•  ${item}`, maxWidth - 8) as string[];
      for (let i = 0; i < lines.length; i++) {
        ensureSpace(15);
        doc.text(lines[i], margin + (i === 0 ? 0 : 12), y);
        y += 14;
      }
    }
    y += 4;
  };

  // Header band
  doc.setFillColor(19, 27, 58);
  doc.rect(0, 0, pageWidth, 86, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('RescueBridge — Incident Intelligence Report', margin, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(221, 214, 254);
  doc.text(
    `From Chaos to Action  ·  Incident ID: ${incident.id}  ·  ${incident.isDemo ? 'DEMO RECORD' : 'SAVED RECORD'}`,
    margin,
    58
  );
  doc.text(`Generated: ${new Date().toLocaleString()}`, margin, 73);

  y = 112;

  // Title & Metadata block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(incident.title, maxWidth) as string[];
  for (const line of titleLines) {
    doc.text(line, margin, y);
    y += 19;
  }
  y += 6;

  const coordText =
    incident.hasCoordinates && isValidCoordinatePair(incident.latitude, incident.longitude)
      ? `${(incident.latitude as number).toFixed(5)}, ${(incident.longitude as number).toFixed(5)}`
      : 'Coordinates not supplied';

  addParagraph(
    `Priority: ${incident.priority}  |  Status: ${incident.status}  |  Category: ${incident.category}\nType: ${incident.incidentType}  |  Location: ${incident.locationText}\nCoordinates: ${coordText}  |  Last Updated: ${formatFullDate(incident.updatedAt)}`,
    9.5,
    [71, 85, 105]
  );

  addSectionHeading('1. Executive Summary & AI Findings');
  addParagraph(incident.summary);

  addSectionHeading('2. Priority Classification Rationale');
  addParagraph(`${incident.priority} Priority — ${incident.priorityExplanation}`);

  addSectionHeading('3. Potential Hazards');
  addBulletList(incident.potentialHazards, 'No specific hazards listed.');

  addSectionHeading('4. Available Evidence');
  addBulletList(incident.availableEvidence, 'No verified evidence items recorded.');

  if (incident.audioTranscript) {
    addSectionHeading('4B. Audio Transcript');
    addParagraph(incident.audioTranscript, 9.5, [51, 65, 85]);
  }

  addSectionHeading('5. Uncertainties & Missing Information');
  addParagraph('Uncertain or unverified details:', 10, [146, 64, 14]);
  addBulletList(incident.uncertainties, 'None flagged.');
  addParagraph('Missing information required for verification:', 10, [91, 33, 182]);
  addBulletList(incident.missingInformation, 'None flagged.');

  addSectionHeading('6. Recommended Safety Actions & Official Resources');
  addBulletList(incident.recommendedActions, 'No actions generated.');
  addParagraph('Official emergency & preparedness resources:', 10, [19, 27, 58]);
  addBulletList(incident.officialResources, 'Contact local emergency services (911 / local equivalent).');

  if (incident.coordinatorNotes.trim()) {
    addSectionHeading('7. Reviewer & Coordinator Notes');
    addParagraph(incident.coordinatorNotes);
  }

  ensureSpace(58);
  y += 8;
  doc.setFillColor(245, 243, 255);
  doc.setDrawColor(196, 181, 253);
  doc.roundedRect(margin, y, maxWidth, 44, 4, 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(76, 29, 149);
  doc.text('IMPORTANT SAFETY & NON-DISPATCH NOTICE', margin + 10, y + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    'RescueBridge is an informational triage and documentation assistant. It does NOT automatically contact 911, fire, police, medical, or utility dispatch. Always contact official emergency services directly for active threats.',
    margin + 10,
    y + 29,
    { maxWidth: maxWidth - 20 }
  );

  doc.save(`RescueBridge-Report-${incident.id}.pdf`);
}
