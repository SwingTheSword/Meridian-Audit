import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Scale,
  Search,
} from 'lucide-react';
import type { AuditReport, ComparisonStatus } from '../types/audit';
import { exportComparisonCsv } from '../utils/exporters';

interface ComparisonViewProps {
  report: AuditReport | null;
  isAuditing: boolean;
  hasDocuments: boolean;
  onGoToDataRoom: () => void;
  onRunAudit: () => void;
}

const STATUS_TABS: Array<'All' | ComparisonStatus> = [
  'All',
  'Material Misstatement',
  'Aggressive Presentation',
  'Timing Difference',
  'Unverified Claim',
  'Verified Match',
];

const STATUS_TEXT_STYLES: Record<ComparisonStatus, string> = {
  'Material Misstatement': 'text-red-700 font-semibold',
  'Aggressive Presentation': 'text-orange-700 font-semibold',
  'Timing Difference': 'text-amber-700 font-medium',
  'Unverified Claim': 'text-slate-700 font-medium',
  'Verified Match': 'text-emerald-700 font-semibold',
};

const VARIANCE_TEXT_STYLES: Record<ComparisonStatus, string> = {
  'Material Misstatement': 'text-red-700 font-semibold',
  'Aggressive Presentation': 'text-orange-700 font-medium',
  'Timing Difference': 'text-amber-700 font-medium',
  'Unverified Claim': 'text-slate-600',
  'Verified Match': 'text-emerald-700 font-medium',
};

export function ComparisonView({
  report,
  isAuditing,
  hasDocuments,
  onGoToDataRoom,
  onRunAudit,
}: ComparisonViewProps) {
  const [selectedStatus, setSelectedStatus] = useState<'All' | ComparisonStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [showAllNotes, setShowAllNotes] = useState(true);

  const items = report?.deckVsFinancials ?? [];

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedStatus !== 'All' && item.status !== selectedStatus) return false;
      if (q) {
        const hay = [
          item.id,
          item.metric,
          item.pitchDeckClaim,
          item.pitchDeckSource,
          item.financialActual,
          item.financialSource,
          item.variance,
          item.status,
          item.auditorCommentary,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, selectedStatus, searchQuery]);

  const isRowExpanded = (id: string) => {
    if (id in expandedIds) return expandedIds[id];
    return showAllNotes;
  };

  const toggleRow = (id: string) => {
    const current = isRowExpanded(id);
    setExpandedIds((prev) => ({ ...prev, [id]: !current }));
  };

  const handleToggleAll = () => {
    const nextState = !showAllNotes;
    setShowAllNotes(nextState);
    setExpandedIds({});
  };

  if (isAuditing) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200">
          <h1 className="text-lg font-semibold text-slate-900">
            Reconciling Pitch Deck Claims Against Audited Financials
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Matching revenue, ARR, margins, EBITDA, cash balances, and customer concentration
            disclosures line by line...
          </p>
        </div>
        <div className="divide-y divide-slate-200">
          {[1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="px-6 py-4 flex items-center gap-6 animate-pulse">
              <div className="h-4 w-32 bg-slate-200 rounded" />
              <div className="h-4 flex-1 bg-slate-200 rounded" />
              <div className="h-4 flex-1 bg-slate-200 rounded" />
              <div className="h-4 w-28 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <section className="bg-white border border-slate-200 rounded-lg px-6 py-16 text-center">
        <Scale className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h1 className="text-base font-semibold text-slate-900">
          No Pitch Deck vs. Financials Reconciliation Yet
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-lg mx-auto">
          Attach both a management pitch deck and financial statements in the Data Room, then run
          the M&amp;A audit to compare every claim against actual verified figures.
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

  const misstatementCount = items.filter((i) => i.status === 'Material Misstatement').length;
  const aggressiveCount = items.filter((i) => i.status === 'Aggressive Presentation').length;
  const verifiedCount = items.filter((i) => i.status === 'Verified Match').length;

  return (
    <div className="space-y-6">
      {/* Summary Header Band */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Pitch Deck Claims vs. Actual Financials
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              <span>{report.dealName}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Line-by-line forensic reconciliation of management claims against source financials</span>
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleToggleAll}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {showAllNotes ? 'Hide Commentary Rows' : 'Show All Commentary'}
            </button>
            <button
              type="button"
              onClick={() => exportComparisonCsv(report)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Claims Audited</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {items.length}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Material Misstatements</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-red-700 mt-1">
              {misstatementCount}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Aggressive Presentation</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-orange-700 mt-1">
              {aggressiveCount}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Verified Matches</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
              {verifiedCount}
            </p>
          </div>
        </div>
      </section>

      {/* Reconciliation Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter metrics, deck claims, actuals, or commentary..."
              className="w-full pl-9 pr-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            {STATUS_TABS.map((status) => {
              const count =
                status === 'All'
                  ? items.length
                  : items.filter((i) => i.status === status).length;
              const isActive = selectedStatus === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setSelectedStatus(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              No reconciliation items match the active filter
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedStatus('All');
                setSearchQuery('');
              }}
              className="mt-3 text-xs font-medium text-blue-700 hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-3 pl-6 pr-2 w-9" aria-label="Toggle commentary" />
                  <th className="py-3 px-3">Metric / Claim</th>
                  <th className="py-3 px-4">Pitch Deck Claim</th>
                  <th className="py-3 px-4">Actual Financial Data</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Variance</th>
                  <th className="py-3 px-6 whitespace-nowrap">Classification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredItems.map((row) => {
                  const expanded = isRowExpanded(row.id);
                  return (
                    <React.Fragment key={row.id}>
                      <tr
                        onClick={() => toggleRow(row.id)}
                        className="cursor-pointer hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 pl-6 pr-2 align-top text-slate-400">
                          {expanded ? (
                            <ChevronDown className="w-4 h-4 text-slate-700 mt-0.5" />
                          ) : (
                            <ChevronRight className="w-4 h-4 mt-0.5" />
                          )}
                        </td>
                        <td className="py-3.5 px-3 align-top">
                          <p className="font-medium text-slate-900">{row.metric}</p>
                          <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                            {row.id}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <p className="text-slate-900 font-mono text-xs sm:text-sm tabular-nums leading-snug">
                            {row.pitchDeckClaim}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">{row.pitchDeckSource}</p>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <p className="text-slate-900 font-mono text-xs sm:text-sm tabular-nums leading-snug">
                            {row.financialActual}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">{row.financialSource}</p>
                        </td>
                        <td
                          className={`py-3.5 px-4 align-top text-right font-mono text-xs sm:text-sm tabular-nums whitespace-nowrap ${
                            VARIANCE_TEXT_STYLES[row.status]
                          }`}
                        >
                          {row.variance}
                        </td>
                        <td
                          className={`py-3.5 px-6 align-top text-xs whitespace-nowrap ${
                            STATUS_TEXT_STYLES[row.status]
                          }`}
                        >
                          {row.status}
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={6} className="px-6 py-3.5 border-t border-slate-100">
                            <div className="pl-7 flex flex-col sm:flex-row sm:items-baseline gap-2">
                              <span className="text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0">
                                Auditor Commentary:
                              </span>
                              <p className="text-sm text-slate-700 leading-relaxed">
                                {row.auditorCommentary}
                              </p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
