import * as XLSX from 'xlsx';
import type { DealDocument, DocumentCategory } from '../types/audit';

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB per file

export function inferDocumentCategory(fileName: string, mimeType: string): DocumentCategory {
  const lower = fileName.toLowerCase();
  if (
    lower.includes('pitch') ||
    lower.includes('deck') ||
    lower.includes('presentation') ||
    lower.includes('teaser') ||
    lower.includes('cim') ||
    lower.includes('overview') ||
    lower.includes('slides')
  ) {
    return 'pitch_deck';
  }
  if (
    lower.endsWith('.csv') ||
    lower.endsWith('.xlsx') ||
    lower.endsWith('.xls') ||
    lower.includes('financial') ||
    lower.includes('income') ||
    lower.includes('balance') ||
    lower.includes('ledger') ||
    lower.includes('p&l') ||
    lower.includes('qoe') ||
    lower.includes('revenue') ||
    lower.includes('audit') ||
    lower.includes('model') ||
    mimeType.includes('spreadsheet') ||
    mimeType === 'text/csv'
  ) {
    return 'financials';
  }
  if (
    lower.includes('contract') ||
    lower.includes('agreement') ||
    lower.includes('msa') ||
    lower.includes('nda') ||
    lower.includes('legal') ||
    lower.includes('board') ||
    lower.includes('consent') ||
    lower.includes('minutes') ||
    lower.includes('cap') ||
    lower.includes('409a') ||
    lower.includes('tax') ||
    lower.includes('patent') ||
    lower.includes('ip') ||
    lower.includes('note') ||
    lower.includes('charter') ||
    lower.includes('litigation')
  ) {
    return 'legal';
  }
  return 'other';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function parseUploadedFile(file: File): Promise<DealDocument> {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 15 MB per-file limit.`);
  }

  const lowerName = file.name.toLowerCase();
  const mimeType = file.type || 'application/octet-stream';
  const category = inferDocumentCategory(file.name, mimeType);
  const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const addedAt = new Date().toISOString();

  // Excel spreadsheets (.xlsx / .xls) -> convert all sheets to structured CSV text
  if (
    lowerName.endsWith('.xlsx') ||
    lowerName.endsWith('.xls') ||
    mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    mimeType === 'application/vnd.ms-excel'
  ) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sections: string[] = [];
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;
      const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false });
      if (csv.trim()) {
        sections.push(`=== WORKBOOK SHEET: ${sheetName} ===\n${csv.trim()}`);
      }
    }
    if (sections.length === 0) {
      throw new Error(`"${file.name}" does not contain readable spreadsheet cells.`);
    }
    return {
      id,
      name: file.name,
      category,
      mimeType: 'text/csv',
      sizeBytes: file.size,
      contentText: sections.join('\n\n'),
      addedAt,
      source: 'upload',
    };
  }

  // Native PDF documents -> base64 for Gemini multimodal document analysis
  if (lowerName.endsWith('.pdf') || mimeType === 'application/pdf') {
    const buffer = await file.arrayBuffer();
    return {
      id,
      name: file.name,
      category,
      mimeType: 'application/pdf',
      sizeBytes: file.size,
      base64Data: arrayBufferToBase64(buffer),
      addedAt,
      source: 'upload',
    };
  }

  // Scanned contract pages / pitch deck slide images -> base64 for Gemini vision
  if (
    mimeType === 'image/png' ||
    mimeType === 'image/jpeg' ||
    mimeType === 'image/webp' ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.webp')
  ) {
    const normalizedMime =
      lowerName.endsWith('.png')
        ? 'image/png'
        : lowerName.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';
    const buffer = await file.arrayBuffer();
    return {
      id,
      name: file.name,
      category,
      mimeType: normalizedMime,
      sizeBytes: file.size,
      base64Data: arrayBufferToBase64(buffer),
      addedAt,
      source: 'upload',
    };
  }

  // Plain text / CSV / Markdown / JSON / TSV / HTML / XML
  if (
    mimeType.startsWith('text/') ||
    mimeType === 'application/json' ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.csv') ||
    lowerName.endsWith('.md') ||
    lowerName.endsWith('.json') ||
    lowerName.endsWith('.tsv') ||
    lowerName.endsWith('.xml') ||
    lowerName.endsWith('.html')
  ) {
    const text = await file.text();
    if (!text.trim()) {
      throw new Error(`"${file.name}" is empty.`);
    }
    return {
      id,
      name: file.name,
      category,
      mimeType: mimeType === 'application/octet-stream' ? 'text/plain' : mimeType,
      sizeBytes: file.size,
      contentText: text,
      addedAt,
      source: 'upload',
    };
  }

  throw new Error(
    `Unsupported file format for "${file.name}". Supported formats: PDF, XLSX/XLS, CSV, TXT, MD, JSON, PNG, JPG, WEBP.`,
  );
}
