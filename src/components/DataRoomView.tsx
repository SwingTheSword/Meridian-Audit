import React, { useRef, useState } from 'react';
import {
  FileText,
  FolderOpen,
  Plus,
  Trash2,
  Upload,
  X,
  Eye,
  AlertCircle,
} from 'lucide-react';
import {
  DOCUMENT_CATEGORY_LABELS,
  type DealDocument,
  type DocumentCategory,
} from '../types/audit';
import { AUDIT_CREDIT_COSTS, type AuditType } from '../types/billing';
import { formatFileSize, parseUploadedFile } from '../utils/fileParser';

interface DataRoomViewProps {
  dealName: string;
  onDealNameChange: (name: string) => void;
  auditFocus: string;
  onAuditFocusChange: (focus: string) => void;
  auditType: AuditType;
  onAuditTypeChange: (type: AuditType) => void;
  isBusinessPlan: boolean;
  documents: DealDocument[];
  onAddDocuments: (docs: DealDocument[]) => void;
  onRemoveDocument: (id: string) => void;
  onUpdateCategory: (id: string, category: DocumentCategory) => void;
  onClearDocuments: () => void;
  onLoadSampleDeal: () => void;
  onRunAudit: () => void;
  isAuditing: boolean;
}

export function DataRoomView({
  dealName,
  onDealNameChange,
  auditFocus,
  onAuditFocusChange,
  auditType,
  onAuditTypeChange,
  isBusinessPlan,
  documents,
  onAddDocuments,
  onRemoveDocument,
  onUpdateCategory,
  onClearDocuments,
  onLoadSampleDeal,
  onRunAudit,
  isAuditing,
}: DataRoomViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showPastePanel, setShowPastePanel] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteCategory, setPasteCategory] = useState<DocumentCategory>('pitch_deck');
  const [pasteBody, setPasteBody] = useState('');
  const [inspectedDocId, setInspectedDocId] = useState<string | null>(null);

  const inspectedDoc = documents.find((d) => d.id === inspectedDocId) ?? null;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const parsed: DealDocument[] = [];
    const errors: string[] = [];

    for (const file of Array.from(fileList)) {
      try {
        const doc = await parseUploadedFile(file);
        parsed.push(doc);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `Failed to read ${file.name}`);
      }
    }

    if (parsed.length > 0) {
      onAddDocuments(parsed);
    }
    if (errors.length > 0) {
      setUploadError(errors.join(' '));
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const handleAddPastedDoc = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedBody = pasteBody.trim();
    if (!trimmedBody) return;

    const cleanName = pasteTitle.trim() || `Pasted_${pasteCategory}_${documents.length + 1}.txt`;
    const finalName = cleanName.includes('.') ? cleanName : `${cleanName}.txt`;
    const newDoc: DealDocument = {
      id: `paste-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: finalName,
      category: pasteCategory,
      mimeType: 'text/plain',
      sizeBytes: new TextEncoder().encode(trimmedBody).length,
      contentText: trimmedBody,
      addedAt: new Date().toISOString(),
      source: 'paste',
    };
    onAddDocuments([newDoc]);
    setPasteTitle('');
    setPasteBody('');
    setShowPastePanel(false);
  };

  const countByCat = {
    pitch_deck: documents.filter((d) => d.category === 'pitch_deck').length,
    financials: documents.filter((d) => d.category === 'financials').length,
    legal: documents.filter((d) => d.category === 'legal').length,
    other: documents.filter((d) => d.category === 'other').length,
  };

  return (
    <div className="space-y-8">
      {/* Deal Configuration Header Section */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Virtual Data Room
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Attach pitch decks, financial statements, contracts, and board records. The audit
              engine cross-examines every file for legal liabilities, missing signatures, and
              revenue reporting discrepancies.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onLoadSampleDeal}
              disabled={isAuditing}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              Load Sample Deal Room
            </button>
            <button
              type="button"
              onClick={() => setShowPastePanel((prev) => !prev)}
              disabled={isAuditing}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Plus className="w-4 h-4 text-slate-500" />
              Paste Document Text
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-6">
          <div>
            <label
              htmlFor="deal-name-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Target Company / Transaction Name
            </label>
            <input
              id="deal-name-input"
              type="text"
              value={dealName}
              onChange={(e) => onDealNameChange(e.target.value)}
              placeholder="e.g., Project Helios (Helios Cloud Logistics Inc.)"
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-colors"
            />
          </div>
          <div>
            <label
              htmlFor="audit-focus-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Additional Auditor Focus (Optional)
            </label>
            <input
              id="audit-focus-input"
              type="text"
              value={auditFocus}
              onChange={(e) => onAuditFocusChange(e.target.value)}
              placeholder="e.g., Verify ASC 606 revenue cutoff, 409A grants, and CoC clauses"
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-colors"
            />
          </div>
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Audit Compute Depth ({isBusinessPlan ? 'Included in Business' : `${AUDIT_CREDIT_COSTS[auditType]} credit${AUDIT_CREDIT_COSTS[auditType] > 1 ? 's' : ''}`})
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                disabled={isAuditing}
                onClick={() => onAuditTypeChange('BASIC')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  auditType === 'BASIC'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Standard · 1 cr
              </button>
              <button
                type="button"
                disabled={isAuditing}
                onClick={() => onAuditTypeChange('DEEP')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  auditType === 'DEEP'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Deep · 2 cr
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Optional Paste Text Drawer */}
      {showPastePanel && (
        <section className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Add Raw Document Excerpt
            </h2>
            <button
              type="button"
              onClick={() => setShowPastePanel(false)}
              aria-label="Close paste panel"
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleAddPastedDoc} className="space-y-4 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label
                  htmlFor="paste-title"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Document File Name
                </label>
                <input
                  id="paste-title"
                  type="text"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  placeholder="e.g., Management_Pitch_Deck_Q4.txt"
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="paste-category"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Document Role
                </label>
                <select
                  id="paste-category"
                  value={pasteCategory}
                  onChange={(e) => setPasteCategory(e.target.value as DocumentCategory)}
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
                >
                  <option value="pitch_deck">Pitch Deck</option>
                  <option value="financials">Financials</option>
                  <option value="legal">Legal &amp; Governance</option>
                  <option value="other">Commercial / Other</option>
                </select>
              </div>
            </div>
            <div>
              <label
                htmlFor="paste-body"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Document Contents
              </label>
              <textarea
                id="paste-body"
                rows={7}
                value={pasteBody}
                onChange={(e) => setPasteBody(e.target.value)}
                placeholder="Paste slide text, financial tables, contract clauses, or signature pages..."
                className="w-full px-3.5 py-2.5 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
              />
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowPastePanel(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!pasteBody.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40"
              >
                Add to Data Room
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Drag & Drop Upload Zone */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`border border-dashed rounded-lg p-6 transition-colors ${
          isDragging
            ? 'border-blue-700 bg-blue-50/40'
            : 'border-slate-300 bg-white hover:border-slate-400'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-2.5 bg-slate-100 border border-slate-200 rounded-md text-slate-700 shrink-0">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Upload Deal Room Files
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Drag and drop PDFs, Excel workbooks (.xlsx/.xls), CSV ledgers, text/markdown
                contracts, or scanned signature page images (up to 15 MB per file).
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.xlsx,.xls,.csv,.txt,.md,.json,.tsv,.png,.jpg,.jpeg,.webp"
              onChange={(e) => void handleFiles(e.target.files)}
              className="sr-only"
              id="file-upload-input"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isAuditing}
              className="px-4 py-2 text-sm font-medium text-slate-900 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              Browse Files
            </button>
          </div>
        </div>
        {uploadError && (
          <div
            role="alert"
            className="mt-4 pt-3 border-t border-red-200 flex items-start gap-2 text-xs text-red-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{uploadError}</span>
          </div>
        )}
      </section>

      {/* Attached Documents Index Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Attached Documents ({documents.length})
            </h2>
            <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
              <span>{countByCat.pitch_deck} Pitch Deck</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>{countByCat.financials} Financials</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>{countByCat.legal} Legal &amp; Governance</span>
              {countByCat.other > 0 && (
                <>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>{countByCat.other} Other</span>
                </>
              )}
            </div>
          </div>
          {documents.length > 0 && (
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onClearDocuments}
                disabled={isAuditing}
                className="text-xs font-medium text-slate-600 hover:text-red-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={onRunAudit}
                disabled={isAuditing}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {isAuditing ? 'Analyzing Documents...' : 'Run M&A Audit'}
              </button>
            </div>
          )}
        </div>

        {documents.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <FolderOpen className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-900">No documents attached</h3>
            <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
              Upload your pitch deck, financial statements, and legal contracts above, or load the
              sample M&amp;A data room to inspect a complete diligence run.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
              >
                Upload Documents
              </button>
              <button
                type="button"
                onClick={onLoadSampleDeal}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Load Sample Deal Room
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-3 px-6">Document Name</th>
                  <th className="py-3 px-4">Document Role</th>
                  <th className="py-3 px-4">Format</th>
                  <th className="py-3 px-4 text-right">Size</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {documents.map((doc) => {
                  const isInspected = inspectedDocId === doc.id;
                  return (
                    <tr
                      key={doc.id}
                      className={`transition-colors ${
                        isInspected ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-3 px-6">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate max-w-md">
                              {doc.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {doc.source === 'sample'
                                ? 'Sample Data Room'
                                : doc.source === 'paste'
                                  ? 'Pasted Excerpt'
                                  : 'Uploaded File'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Category for ${doc.name}`}
                          value={doc.category}
                          disabled={isAuditing}
                          onChange={(e) =>
                            onUpdateCategory(doc.id, e.target.value as DocumentCategory)
                          }
                          className="text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded px-2.5 py-1.5 focus:border-slate-900"
                        >
                          {(Object.keys(DOCUMENT_CATEGORY_LABELS) as DocumentCategory[]).map(
                            (catKey) => (
                              <option key={catKey} value={catKey}>
                                {DOCUMENT_CATEGORY_LABELS[catKey]}
                              </option>
                            ),
                          )}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-600 whitespace-nowrap">
                        {doc.mimeType === 'application/pdf'
                          ? 'PDF (Multimodal)'
                          : doc.mimeType.startsWith('image/')
                            ? 'Image Scan'
                            : doc.mimeType === 'text/csv'
                              ? 'CSV / Ledger'
                              : 'Text'}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-600 text-right tabular-nums whitespace-nowrap">
                        {formatFileSize(doc.sizeBytes)}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setInspectedDocId(isInspected ? null : doc.id)
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {isInspected ? 'Close' : 'Inspect'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (isInspected) setInspectedDocId(null);
                              onRemoveDocument(doc.id);
                            }}
                            disabled={isAuditing}
                            aria-label={`Remove ${doc.name}`}
                            className="p-1 text-slate-400 hover:text-red-700 transition-colors disabled:opacity-40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Inline Document Inspector */}
      {inspectedDoc && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 truncate">
                Document Preview — {inspectedDoc.name}
              </h3>
              <p className="text-xs text-slate-500">
                {DOCUMENT_CATEGORY_LABELS[inspectedDoc.category]} · {formatFileSize(inspectedDoc.sizeBytes)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInspectedDocId(null)}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-200/70 transition-colors"
              aria-label="Close document preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-6 max-h-[420px] overflow-auto">
            {inspectedDoc.contentText ? (
              <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed">
                {inspectedDoc.contentText}
              </pre>
            ) : inspectedDoc.mimeType.startsWith('image/') && inspectedDoc.base64Data ? (
              <img
                src={`data:${inspectedDoc.mimeType};base64,${inspectedDoc.base64Data}`}
                alt={inspectedDoc.name}
                className="max-w-full max-h-[360px] object-contain border border-slate-200"
              />
            ) : (
              <p className="text-sm text-slate-600">
                Binary PDF attached ({formatFileSize(inspectedDoc.sizeBytes)}). The full PDF pages,
                tables, charts, and signature blocks will be sent directly to the multimodal audit
                engine.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
