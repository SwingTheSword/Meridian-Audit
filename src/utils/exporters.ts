import type { AuditReport } from '../types/audit';

function escapeCsvCell(value: string): string {
  const normalized = String(value ?? '').replace(/\r?\n/g, ' ');
  if (normalized.includes(',') || normalized.includes('"') || normalized.includes('\n')) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'ma_audit'
  );
}

export function exportRedFlagsCsv(report: AuditReport): void {
  const headers = [
    'ID',
    'Severity',
    'Category',
    'Title',
    'Source Document',
    'Citation',
    'Financial / Deal Impact',
    'Evidence Excerpt',
    'Senior Auditor Analysis',
    'Recommended Remediation',
  ];

  const rows = report.redFlags.map((flag) =>
    [
      flag.id,
      flag.severity,
      flag.category,
      flag.title,
      flag.sourceDocument,
      flag.locationCitation,
      flag.financialImpact,
      flag.evidenceExcerpt,
      flag.analysis,
      flag.recommendedAction,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  triggerDownload(`${slugify(report.dealName)}_red_flags.csv`, csv, 'text/csv;charset=utf-8;');
}

export function exportComparisonCsv(report: AuditReport): void {
  const headers = [
    'ID',
    'Metric / Claim',
    'Pitch Deck Claim',
    'Pitch Deck Source',
    'Actual Financial Data',
    'Financial Source',
    'Variance',
    'Classification',
    'Auditor Commentary',
  ];

  const rows = report.deckVsFinancials.map((row) =>
    [
      row.id,
      row.metric,
      row.pitchDeckClaim,
      row.pitchDeckSource,
      row.financialActual,
      row.financialSource,
      row.variance,
      row.status,
      row.auditorCommentary,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  triggerDownload(
    `${slugify(report.dealName)}_deck_vs_financials.csv`,
    csv,
    'text/csv;charset=utf-8;',
  );
}

function escapeMd(val: string): string {
  return String(val ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export function exportAuditMarkdown(report: AuditReport, brandName?: string): void {
  const headerTitle = brandName?.trim()
    ? `# ${brandName.trim()} — M&A Due Diligence Audit Memorandum (${report.dealName})`
    : `# M&A Due Diligence Audit Memorandum — ${report.dealName}`;

  const lines: string[] = [
    headerTitle,
    '',
    `- **Audit Timestamp:** ${new Date(report.auditedAt).toLocaleString()}`,
    `- **Executive Verdict:** ${report.executiveVerdict}`,
    `- **Total Quantified Exposure:** ${report.totalQuantifiedExposure}`,
    `- **Documents Analyzed:** ${report.documentsAnalyzed.join(', ')}`,
    '',
    '## 1. Executive Summary',
    '',
    report.executiveSummary,
    '',
    '## 2. Valuation, Quality of Earnings & Working Capital Impact',
    '',
    report.valuationImpactSummary,
    '',
    '## 3. Table of Red Flags',
    '',
    '| ID | Severity | Category | Issue | Source & Citation | Financial Impact | Recommended Action |',
    '| :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
    ...report.redFlags.map(
      (f) =>
        `| ${escapeMd(f.id)} | ${escapeMd(f.severity)} | ${escapeMd(f.category)} | ${escapeMd(f.title)} | ${escapeMd(f.sourceDocument)} (${escapeMd(f.locationCitation)}) | ${escapeMd(f.financialImpact)} | ${escapeMd(f.recommendedAction)} |`,
    ),
    '',
    '## 4. Pitch Deck Claims vs. Actual Financial Data',
    '',
    '| ID | Metric | Pitch Deck Claim | Actual Financial Data | Variance | Status | Auditor Commentary |',
    '| :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
    ...report.deckVsFinancials.map(
      (c) =>
        `| ${escapeMd(c.id)} | ${escapeMd(c.metric)} | ${escapeMd(c.pitchDeckClaim)} (${escapeMd(c.pitchDeckSource)}) | ${escapeMd(c.financialActual)} (${escapeMd(c.financialSource)}) | ${escapeMd(c.variance)} | ${escapeMd(c.status)} | ${escapeMd(c.auditorCommentary)} |`,
    ),
    '',
    '## 5. Information Request List (IRL)',
    '',
    '| ID | Priority | Requested Item | Owner | Rationale |',
    '| :--- | :--- | :--- | :--- | :--- |',
    ...report.informationRequestList.map(
      (i) =>
        `| ${escapeMd(i.id)} | ${escapeMd(i.priority)} | ${escapeMd(i.item)} | ${escapeMd(i.owner)} | ${escapeMd(i.rationale)} |`,
    ),
  ];

  triggerDownload(
    `${slugify(report.dealName)}_audit_memorandum.md`,
    lines.join('\n'),
    'text/markdown;charset=utf-8;',
  );
}
