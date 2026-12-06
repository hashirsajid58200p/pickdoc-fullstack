import PDFDocument from 'pdfkit';
import type { IPrescription } from './prescription.model.js';

export type PrescriptionPdfInput = Pick<
  IPrescription,
  | 'rxCode'
  | 'appointmentUid'
  | 'diagnosis'
  | 'clinicalNotes'
  | 'medications'
  | 'advice'
  | 'followUpDate'
  | 'doctorSnapshot'
  | 'patientSnapshot'
  | 'issuedAt'
>;

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/** Generates a clean light-mode clinical A4 prescription PDF buffer via PDFKit. */
export async function buildPrescriptionPdfBuffer(rx: PrescriptionPdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: `Pickdoc Prescription ${rx.rxCode}`,
        Author: rx.doctorSnapshot.name,
        Subject: `Clinical Prescription (${rx.appointmentUid})`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const left = 48;
    const contentWidth = pageWidth - left * 2;

    // 1. Deep Clinical Navy Top Header Bar
    doc.rect(0, 0, pageWidth, 84).fill('#0B1F44');

    // Vector Swiss cross mark
    doc.roundedRect(left, 24, 24, 24, 5).fill('#FFFFFF');
    doc.rect(left + 10.2, 28.5, 3.6, 15).fill('#0B1F44');
    doc.rect(left + 4.5, 34.2, 15, 3.6).fill('#0B1F44');

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(18)
      .text('Pickdoc', left + 34, 26);
    doc
      .fillColor('#BFDBFE')
      .font('Helvetica')
      .fontSize(9)
      .text('CLINICAL DIGITAL PRESCRIPTION', left + 34, 48);

    // Right metadata in header
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(13)
      .text(rx.rxCode, left, 27, { width: contentWidth, align: 'right' });
    doc
      .fillColor('#BFDBFE')
      .font('Helvetica')
      .fontSize(9)
      .text(
        `Issued ${formatDate(new Date(rx.issuedAt))}  ·  Visit ${rx.appointmentUid}`,
        left,
        47,
        { width: contentWidth, align: 'right' },
      );

    let y = 108;

    // 2. 2-Column Physician & Patient Details
    const colWidth = (contentWidth - 16) / 2;
    const boxHeight = 86;

    doc
      .roundedRect(left, y, colWidth, boxHeight, 6)
      .fillAndStroke('#F7F9FC', '#CBD5E1');
    doc
      .roundedRect(left + colWidth + 16, y, colWidth, boxHeight, 6)
      .fillAndStroke('#F7F9FC', '#CBD5E1');

    doc
      .fillColor('#64748B')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text('PRESCRIBING PHYSICIAN', left + 12, y + 10);
    doc
      .fillColor('#0A1931')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(rx.doctorSnapshot.name, left + 12, y + 23, { width: colWidth - 24 });
    doc
      .fillColor('#102A5C')
      .font('Helvetica')
      .fontSize(9)
      .text(`${rx.doctorSnapshot.speciality} · ${rx.doctorSnapshot.degree}`, left + 12, y + 38, {
        width: colWidth - 24,
      });
    doc
      .fillColor('#475569')
      .fontSize(8.5)
      .text(rx.doctorSnapshot.clinicAddress, left + 12, y + 54, { width: colWidth - 24 });

    const px = left + colWidth + 28;
    doc
      .fillColor('#64748B')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text('PATIENT DETAILS', px, y + 10);
    doc
      .fillColor('#0A1931')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(rx.patientSnapshot.name, px, y + 23, { width: colWidth - 24 });
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(9)
      .text(rx.patientSnapshot.email, px, y + 38, { width: colWidth - 24 });
    const demog = [
      rx.patientSnapshot.gender || null,
      rx.patientSnapshot.dob ? `DOB ${rx.patientSnapshot.dob}` : null,
      rx.patientSnapshot.phone || null,
    ]
      .filter(Boolean)
      .join('  ·  ');
    doc.fontSize(8.5).text(demog || 'Verified Pickdoc Patient', px, y + 54, {
      width: colWidth - 24,
    });

    y += boxHeight + 18;

    // 3. Diagnosis Box
    const diagTextHeight = doc.heightOfString(rx.diagnosis, { width: contentWidth - 24 });
    const diagBoxH = Math.max(46, diagTextHeight + 28);
    doc
      .roundedRect(left, y, contentWidth, diagBoxH, 6)
      .fillAndStroke('#F7F9FC', '#CBD5E1');
    doc
      .fillColor('#64748B')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text('CLINICAL DIAGNOSIS', left + 12, y + 9);
    doc
      .fillColor('#0A1931')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(rx.diagnosis, left + 12, y + 22, { width: contentWidth - 24 });

    y += diagBoxH + 18;

    // 4. Medications Table Header
    doc
      .fillColor('#0A1931')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('Rx — Prescribed Medications', left, y);
    y += 18;

    const cols = {
      med: { x: left + 10, w: 132 },
      dosage: { x: left + 148, w: 68 },
      freq: { x: left + 222, w: 86 },
      dur: { x: left + 314, w: 62 },
      inst: { x: left + 382, w: contentWidth - 390 },
    };

    const drawTableHeader = (topY: number) => {
      doc.rect(left, topY, contentWidth, 24).fill('#0B1F44');
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);
      doc.text('MEDICATION', cols.med.x, topY + 8, { width: cols.med.w });
      doc.text('DOSAGE', cols.dosage.x, topY + 8, { width: cols.dosage.w });
      doc.text('FREQUENCY', cols.freq.x, topY + 8, { width: cols.freq.w });
      doc.text('DURATION', cols.dur.x, topY + 8, { width: cols.dur.w });
      doc.text('INSTRUCTIONS', cols.inst.x, topY + 8, { width: cols.inst.w });
      return topY + 24;
    };

    y = drawTableHeader(y);

    rx.medications.forEach((m, idx) => {
      doc.font('Helvetica').fontSize(9);
      const h1 = doc.heightOfString(m.name, { width: cols.med.w });
      const h2 = doc.heightOfString(m.frequency, { width: cols.freq.w });
      const h3 = doc.heightOfString(m.instructions || 'As directed', { width: cols.inst.w });
      const rowHeight = Math.max(28, Math.max(h1, h2, h3) + 14);

      if (y + rowHeight > doc.page.height - 150) {
        doc.addPage();
        y = drawTableHeader(48);
      }

      doc
        .rect(left, y, contentWidth, rowHeight)
        .fill(idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC');
      doc
        .moveTo(left, y + rowHeight)
        .lineTo(left + contentWidth, y + rowHeight)
        .strokeColor('#E2E8F0')
        .lineWidth(0.75)
        .stroke();

      doc
        .fillColor('#0A1931')
        .font('Helvetica-Bold')
        .fontSize(9)
        .text(m.name, cols.med.x, y + 8, { width: cols.med.w });
      doc
        .fillColor('#102A5C')
        .font('Helvetica')
        .fontSize(9)
        .text(m.dosage, cols.dosage.x, y + 8, { width: cols.dosage.w });
      doc
        .fillColor('#0A1931')
        .text(m.frequency, cols.freq.x, y + 8, { width: cols.freq.w });
      doc.text(m.duration, cols.dur.x, y + 8, { width: cols.dur.w });
      doc
        .fillColor('#475569')
        .text(m.instructions || 'As directed', cols.inst.x, y + 8, { width: cols.inst.w });

      y += rowHeight;
    });

    y += 18;

    // 5. Clinical Advice / Notes / Follow-up
    if (rx.advice || rx.clinicalNotes || rx.followUpDate) {
      if (y > doc.page.height - 160) {
        doc.addPage();
        y = 48;
      }

      if (rx.advice) {
        doc
          .fillColor('#64748B')
          .font('Helvetica-Bold')
          .fontSize(8)
          .text('PATIENT ADVICE & CARE PLAN', left, y);
        y += 12;
        doc
          .fillColor('#0A1931')
          .font('Helvetica')
          .fontSize(9.5)
          .text(rx.advice, left, y, { width: contentWidth });
        y += doc.heightOfString(rx.advice, { width: contentWidth }) + 12;
      }

      if (rx.clinicalNotes) {
        doc
          .fillColor('#64748B')
          .font('Helvetica-Bold')
          .fontSize(8)
          .text('CLINICAL OBSERVATIONS', left, y);
        y += 12;
        doc
          .fillColor('#475569')
          .font('Helvetica')
          .fontSize(9.5)
          .text(rx.clinicalNotes, left, y, { width: contentWidth });
        y += doc.heightOfString(rx.clinicalNotes, { width: contentWidth }) + 12;
      }

      if (rx.followUpDate) {
        doc
          .roundedRect(left, y, contentWidth, 30, 5)
          .fillAndStroke('#E8F0FC', '#BFDBFE');
        doc
          .fillColor('#0B1F44')
          .font('Helvetica-Bold')
          .fontSize(9)
          .text(
            `Recommended Follow-up Date: ${formatDate(new Date(rx.followUpDate))}`,
            left + 12,
            y + 10,
          );
        y += 42;
      }
    }

    // 6. Signature & Immutable Verification Footer
    const footerY = Math.max(y + 16, doc.page.height - 96);
    doc
      .moveTo(left, footerY)
      .lineTo(left + contentWidth, footerY)
      .strokeColor('#CBD5E1')
      .lineWidth(0.75)
      .stroke();

    doc
      .fillColor('#0A1931')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(rx.doctorSnapshot.name, left, footerY + 10);
    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(8)
      .text(
        `${rx.doctorSnapshot.speciality}  ·  Issued electronically via Pickdoc Clinical Scheduling`,
        left,
        footerY + 24,
      );
    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(8)
      .text(`Record ID: ${rx.rxCode}  ·  ${rx.appointmentUid}`, left, footerY + 12, {
        width: contentWidth,
        align: 'right',
      });

    doc.end();
  });
}
