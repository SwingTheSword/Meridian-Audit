import React from 'react';
import { Download, FileCheck2, Printer } from 'lucide-react';
import type { AuditReport, ExecutiveVerdict } from '../types/audit';
import {
  exportAuditMarkdown,
  exportComparisonCsv,
  exportRedFlagsCsv,
} from '../utils/exporters';

interface AuditMemoViewProps {
  report: AuditReport | null;
  isAuditing: boolean;
  hasDocuments: boolean;
  canExportPdf: boolean;
  whiteLabelBrandName?: string;
  onOpenBilling: () => void;
  onGoToDataRoom: () => void;
  onRunAudit: () => void;
}

const VERDICT_STYLES: Record<ExecutiveVerdict, string> = {
  'High Risk — Recommend Walk-Away Review': 'text-red-700',
  'Pause Pending Cure of Blockers': 'text-red-700',
  'Proceed with Price Adjustment & Indemnities': 'text-amber-700',
  'Standard Conditions Apply': 'text-emerald-700',
};

const PRIORITY_STYLES: Record<'Closing Blocker' | 'Pre-Signing' | 'Post-Closing', string> = {
  'Closing Blocker': 'text-red-700 font-semibold',
  'Pre-Signing': 'text-orange-700 font-semibold',
  'Post-Closing': 'text-slate-600 font-medium',
};

export function AuditMemoView({
  report,
  isAuditing,
  hasDocuments,
  canExportPdf,
  whiteLabelBrandName,
  onOpenBilling,
  onGoToDataRoom,
  onRunAudit,
}: AuditMemoViewProps) {
  if (isAuditing) {
    return (
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 animate-pulse">
        <div className="h-6 w-64 bg-slate-200 rounded" />
        <div className="h-4 w-full bg-slate-200 rounded" />
        <div className="h-4 w-5/6 bg-slate-200 rounded" />
        <div className="h-4 w-2/3 bg-slate-200 rounded" />
      </section>
    );
  }

  if (!report) {
    return (
      <section className="bg-white border border-slate-200 rounded-lg px-6 py-16 text-center">
        <FileCheck2 className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h1 className="text-base font-semibold text-slate-900">
          No Audit Memorandum Generated Yet
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-lg mx-auto">
          Complete an M&amp;A audit run to generate the executive transaction memorandum, valuation
          impact summary, and closing Information Request List (IRL).
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          {hasDocuments ? (
            <button
              type="button"
              onClick={onRunAudit}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
            >
              Run M&amp;A Audit
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToDataRoom}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
            >
              Open Data Room
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Executive Header & Export Actions */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            {whiteLabelBrandName && (
              <p className="text-xs font-semibold text-slate-600 mb-1">
                {whiteLabelBrandName}
              </p>
            )}
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Executive Due Diligence Memorandum
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              <span>{report.dealName}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="tabular-nums">
                Completed {new Date(report.auditedAt).toLocaleString()}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 no-print shrink-0">
            <button
              type="button"
              onClick={() => exportAuditMarkdown(report, whiteLabelBrandName)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download Brief (.md)
            </button>
            <button
              type="button"
              onClick={() => exportRedFlagsCsv(report)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Red Flags CSV
            </button>
            <button
              type="button"
              onClick={() => exportComparisonCsv(report)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Reconciliation CSV
            </button>
            <button
              type="button"
              onClick={() => (canExportPdf ? window.print() : onOpenBilling())}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              {canExportPdf ? 'Print / PDF' : 'Unlock PDF (Pro)'}
            </button>
          </div>
        </div>

        {/* Verdict & Quantified Exposure Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="px-6 py-5">
            <p className="text-xs text-slate-500">Transaction Recommendation</p>
            <p
              className={`text-base font-semibold mt-1 ${
                VERDICT_STYLES[report.executiveVerdict] ?? 'text-slate-900'
              }`}
            >
              {report.executiveVerdict}
            </p>
          </div>
          <div className="px-6 py-5">
            <p className="text-xs text-slate-500">Total Quantified Exposure &amp; Variance</p>
            <p className="text-base font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {report.totalQuantifiedExposure}
            </p>
          </div>
        </div>
      </section>

      {/* Executive Summary & Valuation Impact (Balanced 2-column grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
            01. Executive Diligence Summary
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed pt-4 flex-1">
            {report.executiveSummary}
          </p>
          <div className="pt-4 mt-4 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-500 mb-1.5">
              Source Files Audited ({report.documentsAnalyzed.length})
            </p>
            <p className="text-xs font-mono text-slate-700 leading-relaxed">
              {report.documentsAnalyzed.join(' · ')}
            </p>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
            02. Valuation, Quality of Earnings &amp; Working Capital Impact
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed pt-4 flex-1">
            {report.valuationImpactSummary}
          </p>
        </section>
      </div>

      {/* Information Request List (IRL) Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            03. Information Request List (IRL) &amp; Closing Conditions
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Required counterparty deliveries, curative filings, and executed agreements prior to
            transaction signing or closing.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="py-3 px-6 whitespace-nowrap">Ref</th>
                <th className="py-3 px-4 whitespace-nowrap">Priority</th>
                <th className="py-3 px-4">Requested Document / Cure</th>
                <th className="py-3 px-4 whitespace-nowrap">Owner</th>
                <th className="py-3 px-6">Diligence Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {report.informationRequestList.map((reqItem) => (
                <tr key={reqItem.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-6 align-top font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                    {reqItem.id}
                  </td>
                  <td
                    className={`py-3.5 px-4 align-top text-xs whitespace-nowrap ${
                      PRIORITY_STYLES[reqItem.priority]
                    }`}
                  >
                    {reqItem.priority}
                  </td>
                  <td className="py-3.5 px-4 align-top font-medium text-slate-900">
                    {reqItem.item}
                  </td>
                  <td className="py-3.5 px-4 align-top text-xs text-slate-700 whitespace-nowrap">
                    {reqItem.owner}
                  </td>
                  <td className="py-3.5 px-6 align-top text-xs text-slate-600 leading-relaxed">
                    {reqItem.rationale}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
