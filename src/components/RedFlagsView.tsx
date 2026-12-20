import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Search,
  ArrowUpDown,
  FileWarning,
} from 'lucide-react';
import type {
  AuditReport,
  RedFlagCategory,
  RedFlagSeverity,
} from '../types/audit';
import { exportRedFlagsCsv } from '../utils/exporters';

interface RedFlagsViewProps {
  report: AuditReport | null;
  isAuditing: boolean;
  hasDocuments: boolean;
  onGoToDataRoom: () => void;
  onRunAudit: () => void;
}

const SEVERITY_RANK: Record<RedFlagSeverity, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

const SEVERITY_TEXT_STYLES: Record<RedFlagSeverity, string> = {
  Critical: 'text-red-700 font-semibold',
  High: 'text-orange-700 font-semibold',
  Medium: 'text-amber-700 font-medium',
  Low: 'text-slate-600 font-medium',
};

const CATEGORY_TABS: Array<'All' | RedFlagCategory> = [
  'All',
  'Legal Liability',
  'Missing Signature',
  'Inconsistent Revenue Reporting',
  'IP & Ownership',
  'Governance & Tax',
  'Customer Concentration',
];

export function RedFlagsView({
  report,
  isAuditing,
  hasDocuments,
  onGoToDataRoom,
  onRunAudit,
}: RedFlagsViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | RedFlagCategory>('All');
  const [selectedSeverity, setSelectedSeverity] = useState<'All' | RedFlagSeverity>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'severity' | 'category' | 'id'>('severity');
  const [sortAsc, setSortAsc] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const flags = report?.redFlags ?? [];

  const filteredFlags = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = flags.filter((flag) => {
      if (selectedCategory !== 'All' && flag.category !== selectedCategory) return false;
      if (selectedSeverity !== 'All' && flag.severity !== selectedSeverity) return false;
      if (q) {
        const haystack = [
          flag.id,
          flag.title,
          flag.category,
          flag.sourceDocument,
          flag.locationCitation,
          flag.evidenceExcerpt,
          flag.financialImpact,
          flag.analysis,
          flag.recommendedAction,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'severity') {
        cmp = (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9);
      } else if (sortBy === 'category') {
        cmp = a.category.localeCompare(b.category);
      } else {
        cmp = a.id.localeCompare(b.id);
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [flags, selectedCategory, selectedSeverity, searchQuery, sortBy, sortAsc]);

  const toggleSort = (col: 'severity' | 'category' | 'id') => {
    if (sortBy === col) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(col);
      setSortAsc(true);
    }
  };

  const toggleRow = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allExpanded =
    filteredFlags.length > 0 && filteredFlags.every((f) => Boolean(expandedIds[f.id]));

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const f of filteredFlags) {
        next[f.id] = true;
      }
      setExpandedIds(next);
    }
  };

  if (isAuditing) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200">
          <h1 className="text-lg font-semibold text-slate-900">
            Auditing Attached Documents for Red Flags
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Cross-examining legal agreements, signature blocks, governance records, and financial
            schedules...
          </p>
        </div>
        <div className="divide-y divide-slate-200">
          {[1, 2, 3, 4, 5, 6].map((row) => (
            <div key={row} className="px-6 py-4 flex items-center gap-6 animate-pulse">
              <div className="h-4 w-12 bg-slate-200 rounded" />
              <div className="h-4 w-16 bg-slate-200 rounded" />
              <div className="h-4 w-36 bg-slate-200 rounded" />
              <div className="h-4 flex-1 bg-slate-200 rounded" />
              <div className="h-4 w-32 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <section className="bg-white border border-slate-200 rounded-lg px-6 py-16 text-center">
        <FileWarning className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h1 className="text-base font-semibold text-slate-900">No Red Flags Audit Run Yet</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-lg mx-auto">
          Run the M&amp;A audit against your attached data room documents to generate a structured
          table of legal liabilities, missing signatures, and inconsistent revenue reporting.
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

  const criticalCount = flags.filter((f) => f.severity === 'Critical').length;
  const highCount = flags.filter((f) => f.severity === 'High').length;
  const missingSigCount = flags.filter((f) => f.category === 'Missing Signature').length;
  const revenueCount = flags.filter((f) => f.category === 'Inconsistent Revenue Reporting').length;
  const legalCount = flags.filter((f) => f.category === 'Legal Liability').length;

  return (
    <div className="space-y-6">
      {/* Header + Quantitative Summary Band (Single flat surface, hairline dividers) */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Table of Red Flags
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              <span>{report.dealName}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>{report.documentsAnalyzed.length} documents audited</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="tabular-nums">
                {new Date(report.auditedAt).toLocaleString()}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleExpandAll}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {allExpanded ? 'Collapse Evidence' : 'Expand All Evidence'}
            </button>
            <button
              type="button"
              onClick={() => exportRedFlagsCsv(report)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Total Red Flags</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {flags.length}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Critical Severity</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-red-700 mt-1">
              {criticalCount}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">High Severity</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-orange-700 mt-1">
              {highCount}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Legal / Signatures</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {legalCount + missingSigCount}
            </p>
          </div>
          <div className="px-6 py-4 col-span-2 sm:col-span-1">
            <p className="text-xs text-slate-500">Revenue Issues</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {revenueCount}
            </p>
          </div>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search red flags, citations, clauses, or dollar impacts..."
                className="w-full pl-9 pr-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
              />
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <label htmlFor="severity-filter" className="text-xs text-slate-600 whitespace-nowrap">
                Severity:
              </label>
              <select
                id="severity-filter"
                value={selectedSeverity}
                onChange={(e) =>
                  setSelectedSeverity(e.target.value as 'All' | RedFlagSeverity)
                }
                className="text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md px-3 py-2 focus:border-slate-900"
              >
                <option value="All">All Severities</option>
                <option value="Critical">Critical Only</option>
                <option value="High">High Only</option>
                <option value="Medium">Medium Only</option>
                <option value="Low">Low Only</option>
              </select>
            </div>
          </div>

          {/* Interactive Category Filter Buttons */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            {CATEGORY_TABS.map((cat) => {
              const count =
                cat === 'All'
                  ? flags.length
                  : flags.filter((f) => f.category === cat).length;
              const isActive = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Red Flags Data Table */}
        {filteredFlags.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No red flags match the current filters</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSelectedSeverity('All');
                setSearchQuery('');
              }}
              className="mt-3 text-xs font-medium text-blue-700 hover:underline"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-3 pl-6 pr-3 w-10" aria-label="Expand row" />
                  <th className="py-3 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('id')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Ref
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('severity')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Severity
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('category')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Category
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Red Flag &amp; Source Citation</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    Financial / Deal Impact
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredFlags.map((flag) => {
                  const isExpanded = Boolean(expandedIds[flag.id]);
                  return (
                    <React.Fragment key={flag.id}>
                      <tr
                        onClick={() => toggleRow(flag.id)}
                        className={`cursor-pointer transition-colors ${
                          isExpanded ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="py-3.5 pl-6 pr-3 align-top text-slate-400">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-slate-700 mt-0.5" />
                          ) : (
                            <ChevronRight className="w-4 h-4 mt-0.5" />
                          )}
                        </td>
                        <td className="py-3.5 px-3 align-top font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                          {flag.id}
                        </td>
                        <td
                          className={`py-3.5 px-3 align-top text-xs whitespace-nowrap ${
                            SEVERITY_TEXT_STYLES[flag.severity]
                          }`}
                        >
                          {flag.severity}
                        </td>
                        <td className="py-3.5 px-3 align-top text-xs text-slate-700 whitespace-nowrap">
                          {flag.category}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <p className="font-medium text-slate-900 leading-snug">
                            {flag.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            <span>{flag.sourceDocument}</span>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span>{flag.locationCitation}</span>
                          </p>
                        </td>
                        <td className="py-3.5 px-4 align-top text-right font-mono text-xs text-slate-900 tabular-nums max-w-[240px]">
                          {flag.financialImpact}
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={6} className="px-6 py-5 border-t border-slate-200/80">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pl-6">
                              <div className="space-y-1.5">
                                <h4 className="text-xs font-semibold text-slate-900">
                                  Source Evidence Excerpt
                                </h4>
                                <p className="text-xs font-mono text-slate-700 leading-relaxed whitespace-pre-wrap bg-white border border-slate-200 rounded p-3">
                                  {flag.evidenceExcerpt}
                                </p>
                              </div>
                              <div className="space-y-1.5">
                                <h4 className="text-xs font-semibold text-slate-900">
                                  Senior Auditor Analysis
                                </h4>
                                <p className="text-sm text-slate-700 leading-relaxed">
                                  {flag.analysis}
                                </p>
                              </div>
                              <div className="space-y-1.5">
                                <h4 className="text-xs font-semibold text-slate-900">
                                  Recommended Deal Remediation
                                </h4>
                                <p className="text-sm text-slate-900 leading-relaxed">
                                  {flag.recommendedAction}
                                </p>
                              </div>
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
