import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertCircle,
  AlertTriangle,
  CreditCard,
  Download,
  FileCheck2,
  FolderOpen,
  History,
  Landmark,
  LogIn,
  LogOut,
  Menu,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  approveDepositRequest,
  commitAuditDebitAndSaveReport,
  DEFAULT_MERCHANT_WALLET_CONFIG,
  deleteSavedAudit,
  ensureUserAccount,
  fulfillVerifiedStripePurchase,
  loadAllDepositRequests,
  loadMerchantLedger,
  loadMerchantWalletConfig,
  loadUserAudits,
  loadUserDepositRequests,
  loadUserLedger,
  recordMerchantPayout,
  rejectDepositRequest,
  saveMerchantWalletConfig,
  submitDirectWalletDeposit,
  subscribeUserAccount,
  updateWhiteLabelBrand,
} from './services/billingStore';
import {
  createSampleDealDocuments,
  SAMPLE_DEAL_NAME,
} from './data/sampleDealRoom';
import type {
  AuditReport,
  DealDocument,
  DocumentCategory,
} from './types/audit';
import {
  ADMIN_EMAIL,
  AUDIT_CREDIT_COSTS,
  type AuditType,
  type BillingServerStatus,
  type CatalogItem,
  type CreditLedgerEntry,
  type DepositRequest,
  type MerchantLedgerEntry,
  type MerchantWalletConfig,
  type SavedAuditRecord,
  type UserAccount,
  type VerifiedStripeSession,
} from './types/billing';
import { DataRoomView } from './components/DataRoomView';
import { RedFlagsView } from './components/RedFlagsView';
import { ComparisonView } from './components/ComparisonView';
import { AuditMemoView } from './components/AuditMemoView';
import { BillingView } from './components/BillingView';
import { ReceivingWalletView } from './components/ReceivingWalletView';
import { exportAuditMarkdown } from './utils/exporters';

type ActiveTab =
  | 'dataroom'
  | 'redflags'
  | 'comparison'
  | 'memo'
  | 'billing'
  | 'wallet';

const TAB_LABELS: Record<ActiveTab, string> = {
  dataroom: 'Data Room',
  redflags: 'Red Flags',
  comparison: 'Deck vs. Financials',
  memo: 'Audit Memorandum',
  billing: 'Billing & Credits',
  wallet: 'Receiving Wallet',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dataroom');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Firebase Auth & Account Entitlements State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Billing, Ledger & Receiving Wallet State
  const [billingStatus, setBillingStatus] = useState<BillingServerStatus | null>(null);
  const [walletConfig, setWalletConfig] = useState<MerchantWalletConfig>(
    DEFAULT_MERCHANT_WALLET_CONFIG,
  );
  const [userLedger, setUserLedger] = useState<CreditLedgerEntry[]>([]);
  const [userDeposits, setUserDeposits] = useState<DepositRequest[]>([]);
  const [savedAudits, setSavedAudits] = useState<SavedAuditRecord[]>([]);
  const [allDeposits, setAllDeposits] = useState<DepositRequest[]>([]);
  const [merchantLedger, setMerchantLedger] = useState<MerchantLedgerEntry[]>([]);
  const [checkoutLoadingSku, setCheckoutLoadingSku] = useState<string | null>(null);
  const [billingNotice, setBillingNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [insufficientCreditsPrompt, setInsufficientCreditsPrompt] = useState(false);

  // Deal Room & Audit Execution State
  const [dealName, setDealName] = useState<string>(SAMPLE_DEAL_NAME);
  const [auditFocus, setAuditFocus] = useState<string>('');
  const [auditType, setAuditType] = useState<AuditType>('BASIC');
  const [documents, setDocuments] = useState<DealDocument[]>(() =>
    createSampleDealDocuments(),
  );
  const [report, setReport] = useState<AuditReport | null>(null);
  const [isAuditing, setIsAuditing] = useState<boolean>(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const isAdmin = Boolean(
    authUser && authUser.emailVerified && authUser.email === ADMIN_EMAIL,
  );

  // Fetch server-side Stripe configuration status (public metadata only)
  useEffect(() => {
    fetch('/api/billing/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: BillingServerStatus | null) => {
        if (data) setBillingStatus(data);
      })
      .catch(() => {
        // Ignore transient status fetch failure
      });
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setUserAccount(null);
        setUserLedger([]);
        setUserDeposits([]);
        setSavedAudits([]);
        setAllDeposits([]);
        setMerchantLedger([]);
      }
    });
    return unsubscribe;
  }, []);

  const refreshAccountCollections = useCallback(
    async (uid: string, adminFlag: boolean) => {
      try {
        const [ledgerRows, auditRows, depositRows, config] = await Promise.all([
          loadUserLedger(uid),
          loadUserAudits(uid),
          loadUserDepositRequests(uid),
          loadMerchantWalletConfig(),
        ]);
        setUserLedger(ledgerRows);
        setSavedAudits(auditRows);
        setUserDeposits(depositRows);
        setWalletConfig(config);

        if (adminFlag) {
          const [ownerDeposits, ownerLedger] = await Promise.all([
            loadAllDepositRequests(),
            loadMerchantLedger(),
          ]);
          setAllDeposits(ownerDeposits);
          setMerchantLedger(ownerLedger);
        }
      } catch (err) {
        console.error('Failed loading Firestore collections:', err);
      }
    },
    [],
  );

  // Initialize user account (3 free signup credits) & subscribe to live entitlements
  useEffect(() => {
    if (!authReady || !authUser) return;

    let unsubAccount: (() => void) | undefined;
    let cancelled = false;

    const boot = async () => {
      try {
        const ensured = await ensureUserAccount(authUser);
        if (cancelled) return;
        setUserAccount(ensured);
        unsubAccount = subscribeUserAccount(authUser.uid, (liveAccount) => {
          if (liveAccount) setUserAccount(liveAccount);
        });
        await refreshAccountCollections(authUser.uid, isAdmin);
      } catch (err) {
        if (!cancelled) {
          setAuthError(
            err instanceof Error
              ? err.message
              : 'Unable to load account entitlements.',
          );
        }
      }
    };

    void boot();
    return () => {
      cancelled = true;
      if (unsubAccount) unsubAccount();
    };
  }, [authReady, authUser, isAdmin, refreshAccountCollections]);

  // Verify Stripe Checkout return session (?checkout=success&session_id=cs_...)
  useEffect(() => {
    if (!authReady || !authUser || !userAccount) return;

    const params = new URLSearchParams(window.location.search);
    const checkoutState = params.get('checkout');
    const sessionId = params.get('session_id');

    if (checkoutState === 'cancelled') {
      setBillingNotice({
        type: 'error',
        message: 'Checkout was cancelled. No charges were made.',
      });
      setActiveTab('billing');
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }

    if (checkoutState === 'success' && sessionId) {
      window.history.replaceState({}, '', window.location.pathname);
      setActiveTab('billing');

      const verifyAndCredit = async () => {
        try {
          const res = await fetch('/api/billing/verify-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, userId: authUser.uid }),
          });
          const payload = (await res.json()) as {
            verified?: VerifiedStripeSession;
            error?: string;
          };
          if (!res.ok || !payload.verified) {
            throw new Error(payload.error || 'Could not verify Stripe payment.');
          }
          const result = await fulfillVerifiedStripePurchase(
            userAccount,
            payload.verified,
          );
          await refreshAccountCollections(authUser.uid, isAdmin);
          setBillingNotice({
            type: 'success',
            message: result.alreadyFulfilled
              ? 'This Stripe checkout session was already credited to your account.'
              : `Payment confirmed — ${payload.verified.itemLabel} has been applied to your account.`,
          });
        } catch (err) {
          setBillingNotice({
            type: 'error',
            message:
              err instanceof Error
                ? err.message
                : 'Unable to verify Stripe payment session.',
          });
        }
      };

      void verifyAndCredit();
    }
  }, [authReady, authUser, userAccount, isAdmin, refreshAccountCollections]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.',
      );
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setActiveTab('dataroom');
  };

  const handleAddDocuments = (newDocs: DealDocument[]) => {
    setDocuments((prev) => [...prev, ...newDocs]);
    setAuditError(null);
  };

  const handleRemoveDocument = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const handleUpdateCategory = (id: string, category: DocumentCategory) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === id ? { ...d, category } : d)),
    );
  };

  const handleClearDocuments = () => {
    setDocuments([]);
    setReport(null);
    setDealName('');
    setAuditError(null);
  };

  const handleLoadSampleDeal = () => {
    setDealName(SAMPLE_DEAL_NAME);
    setAuditFocus('');
    setDocuments(createSampleDealDocuments());
    setReport(null);
    setAuditError(null);
    setActiveTab('dataroom');
  };

  // --- Audit Engine Guard (Pay-Per-Use Credit Deduction) ---
  const handleRunAudit = async () => {
    if (documents.length === 0 || isAuditing) return;

    // 1. Require authenticated account so Freemium 3-credit hook & Pay-Per-Use Guard apply
    if (!authUser || !userAccount) {
      setAuditError(
        'Sign in with Google to receive 3 free M&A Audit Credits and run document audits.',
      );
      return;
    }

    // 2. Check Business unlimited plan OR sufficient credits before invoking compute
    const cost = AUDIT_CREDIT_COSTS[auditType];
    const hasAccess =
      userAccount.plan === 'BUSINESS' || userAccount.creditBalance >= cost;

    if (!hasAccess) {
      setInsufficientCreditsPrompt(true);
      setActiveTab('billing');
      return;
    }

    setInsufficientCreditsPrompt(false);
    setIsAuditing(true);
    setAuditError(null);
    setActiveTab('redflags');
    setMobileMenuOpen(false);

    try {
      const response = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dealName: dealName.trim() || 'Untitled M&A Transaction',
          auditFocus: auditFocus.trim(),
          auditType,
          documents: documents.map((d) => ({
            id: d.id,
            name: d.name,
            category: d.category,
            mimeType: d.mimeType,
            contentText: d.contentText,
            base64Data: d.base64Data,
          })),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        report?: AuditReport;
        error?: string;
      };

      if (!response.ok || !payload.report) {
        throw new Error(
          payload.error || `Audit request failed with status ${response.status}.`,
        );
      }

      const completedReport = payload.report;

      // 3. Atomically deduct credits (1 Basic / 2 Deep / 0 Business) & persist audit in Firestore
      await commitAuditDebitAndSaveReport(
        authUser.uid,
        auditType,
        completedReport,
        documents.length,
      );

      setReport(completedReport);
      await refreshAccountCollections(authUser.uid, isAdmin);
    } catch (err) {
      if (err instanceof Error && err.message === 'INSUFFICIENT_CREDITS') {
        setInsufficientCreditsPrompt(true);
        setActiveTab('billing');
      } else {
        setAuditError(
          err instanceof Error ? err.message : 'Unable to complete M&A audit.',
        );
      }
    } finally {
      setIsAuditing(false);
    }
  };

  const handleStartStripeCheckout = async (item: CatalogItem) => {
    if (!authUser || !userAccount) {
      await handleSignIn();
      return;
    }
    setCheckoutLoadingSku(item.sku);
    setBillingNotice(null);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku: item.sku,
          userId: authUser.uid,
          userEmail: userAccount.email,
          stripeCustomerId: userAccount.stripeCustomerId,
        }),
      });
      const payload = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !payload.url) {
        throw new Error(payload.error || 'Unable to start Stripe Checkout.');
      }
      window.location.href = payload.url;
    } catch (err) {
      setBillingNotice({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Could not initiate card checkout.',
      });
    } finally {
      setCheckoutLoadingSku(null);
    }
  };

  const handleSubmitDirectDeposit = async (
    item: CatalogItem,
    paymentReference: string,
    senderNote: string,
  ) => {
    if (!authUser || !userAccount) return;
    await submitDirectWalletDeposit(
      userAccount,
      item,
      paymentReference,
      senderNote,
    );
    await refreshAccountCollections(authUser.uid, isAdmin);
    setBillingNotice({
      type: 'success',
      message: `Payment proof submitted for ${item.name}. Your account will be credited as soon as the wallet owner confirms receipt.`,
    });
  };

  const handleUpdateWhiteLabelBrand = async (brandName: string) => {
    if (!authUser) return;
    await updateWhiteLabelBrand(authUser.uid, brandName);
    setBillingNotice({
      type: 'success',
      message: 'Custom white-label firm branding saved.',
    });
  };

  const handleSaveWalletConfig = async (
    config: Omit<MerchantWalletConfig, 'updatedAtIso'>,
  ) => {
    await saveMerchantWalletConfig(config);
    const updated = await loadMerchantWalletConfig();
    setWalletConfig(updated);
  };

  const handleApproveDeposit = async (req: DepositRequest) => {
    if (!authUser || !authUser.email) return;
    await approveDepositRequest(authUser.email, req);
    await refreshAccountCollections(authUser.uid, isAdmin);
  };

  const handleRejectDeposit = async (reqId: string) => {
    if (!authUser || !authUser.email) return;
    await rejectDepositRequest(authUser.email, reqId);
    await refreshAccountCollections(authUser.uid, isAdmin);
  };

  const handleRecordPayout = async (
    amountCents: number,
    source: 'BANK_PAYOUT' | 'CRYPTO_WITHDRAWAL',
    destination: string,
    referenceId: string,
    note: string,
  ) => {
    if (!authUser || !authUser.email) return;
    await recordMerchantPayout(
      authUser.uid,
      authUser.email,
      amountCents,
      source,
      destination,
      referenceId,
      note,
    );
    await refreshAccountCollections(authUser.uid, isAdmin);
  };

  const handleSelectSavedAudit = (record: SavedAuditRecord) => {
    setReport(record.report);
    setDealName(record.dealName);
    setAuditError(null);
    setActiveTab('redflags');
    setMobileMenuOpen(false);
  };

  const handleDeleteSavedAudit = async (
    e: React.MouseEvent,
    auditId: string,
  ) => {
    e.stopPropagation();
    if (!authUser) return;
    await deleteSavedAudit(authUser.uid, auditId);
    setSavedAudits((prev) => prev.filter((a) => a.id !== auditId));
  };

  const pendingDepositsCount = allDeposits.filter(
    (d) => d.status === 'PENDING',
  ).length;

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    meta?: string;
  }> = [
    {
      id: 'dataroom',
      label: 'Data Room',
      icon: FolderOpen,
      meta: String(documents.length),
    },
    {
      id: 'redflags',
      label: 'Red Flags',
      icon: AlertTriangle,
      meta: report ? String(report.redFlags.length) : undefined,
    },
    {
      id: 'comparison',
      label: 'Deck vs. Financials',
      icon: Scale,
      meta: report ? String(report.deckVsFinancials.length) : undefined,
    },
    {
      id: 'memo',
      label: 'Audit Memorandum',
      icon: FileCheck2,
      meta: report ? String(report.informationRequestList.length) : undefined,
    },
    {
      id: 'billing',
      label: 'Billing & Credits',
      icon: CreditCard,
      meta: userAccount
        ? userAccount.plan === 'BUSINESS'
          ? 'Unl.'
          : `${userAccount.creditBalance} cr`
        : undefined,
    },
    ...(isAdmin
      ? [
          {
            id: 'wallet' as ActiveTab,
            label: 'Receiving Wallet',
            icon: Landmark,
            meta:
              pendingDepositsCount > 0
                ? `${pendingDepositsCount} new`
                : undefined,
          },
        ]
      : []),
  ];

  const auditCostLabel =
    userAccount?.plan === 'BUSINESS'
      ? 'Run M&A Audit'
      : `Run Audit (${AUDIT_CREDIT_COSTS[auditType]} cr)`;

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Wordmark */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
          Meridian Audit
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <nav className="p-3 space-y-1" aria-label="Workspace views">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.meta && (
                <span
                  className={`text-xs font-mono tabular-nums ml-2 shrink-0 ${
                    isActive ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {item.meta}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Persisted Firestore Audit History */}
      <div className="mt-2 pt-3 border-t border-slate-200 flex-1 overflow-y-auto px-3 pb-3">
        <div className="px-3 mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <History className="w-3.5 h-3.5" />
          <span>Saved Audits</span>
        </div>

        {!authUser ? (
          <p className="px-3 text-xs text-slate-400 leading-relaxed">
            Sign in to save audit reports and track your credit balance across sessions.
          </p>
        ) : savedAudits.length === 0 ? (
          <p className="px-3 text-xs text-slate-400 leading-relaxed">
            Completed audits are saved automatically to your account.
          </p>
        ) : (
          <ul className="space-y-1">
            {savedAudits.map((record) => (
              <li key={record.id}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectSavedAudit(record)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectSavedAudit(record);
                    }
                  }}
                  className="group w-full text-left px-3 py-2 rounded-md hover:bg-slate-100 transition-colors cursor-pointer flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800 truncate">
                      {record.dealName}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                      {record.redFlagCount} flags · {record.auditType} ·{' '}
                      {new Date(record.createdAtIso).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => void handleDeleteSavedAudit(e, record.id)}
                    aria-label={`Delete saved audit ${record.dealName}`}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-slate-400 hover:text-red-700 transition-opacity shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Account & Wallet Balance Footer */}
      <div className="p-4 border-t border-slate-200 shrink-0">
        {!authReady ? (
          <div className="h-9 bg-slate-100 rounded animate-pulse" />
        ) : authUser && userAccount ? (
          <div className="space-y-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {userAccount.displayName}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {userAccount.plan} ·{' '}
                <span className="font-mono tabular-nums text-slate-800">
                  {userAccount.plan === 'BUSINESS'
                    ? 'Unlimited'
                    : `${userAccount.creditBalance} credits`}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void handleSignIn()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In (3 Free Credits)
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Bar */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm min-w-0 truncate"
            >
              <span className="font-medium text-slate-500 whitespace-nowrap shrink-0 hidden sm:inline">
                Deals
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="text-slate-700 font-medium truncate max-w-[160px] sm:max-w-[260px]">
                {dealName.trim() || 'Untitled Deal'}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="text-slate-900 font-semibold whitespace-nowrap shrink-0">
                {TAB_LABELS[activeTab]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {report && !isAuditing && (
              <button
                type="button"
                onClick={() =>
                  exportAuditMarkdown(
                    report,
                    userAccount?.hasWhiteLabel
                      ? userAccount.whiteLabelBrandName
                      : undefined,
                  )
                }
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Export Memo
              </button>
            )}
            {!authUser && authReady ? (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Sign In to Audit
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleRunAudit()}
                disabled={documents.length === 0 || isAuditing}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                {isAuditing ? 'Auditing...' : auditCostLabel}
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {authError && (
            <div
              role="alert"
              className="mb-6 bg-white border border-red-300 rounded-lg px-5 py-4 flex items-center justify-between gap-4 text-sm text-red-800"
            >
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Dismiss
              </button>
            </div>
          )}

          {insufficientCreditsPrompt && (
            <div
              role="alert"
              className="mb-6 bg-white border border-amber-300 rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Insufficient Audit Credits
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    A {auditType === 'DEEP' ? 'Deep Diligence Audit requires 2 credits' : 'Standard Audit requires 1 credit'},
                    and your current balance is {userAccount?.creditBalance ?? 0} credits. Select a
                    Credit Pack or upgrade to Pro/Business below to continue.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInsufficientCreditsPrompt(false)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {auditError && (
            <div
              role="alert"
              className="mb-6 bg-white border border-red-300 rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-red-800">Audit Notice</h2>
                  <p className="text-sm text-slate-700 mt-0.5">{auditError}</p>
                </div>
              </div>
              {!authUser ? (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Sign In with Google
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleRunAudit()}
                  disabled={documents.length === 0 || isAuditing}
                  className="px-3.5 py-1.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 whitespace-nowrap shrink-0"
                >
                  Retry Audit
                </button>
              )}
            </div>
          )}

          {activeTab === 'dataroom' && (
            <DataRoomView
              dealName={dealName}
              onDealNameChange={setDealName}
              auditFocus={auditFocus}
              onAuditFocusChange={setAuditFocus}
              auditType={auditType}
              onAuditTypeChange={setAuditType}
              isBusinessPlan={userAccount?.plan === 'BUSINESS'}
              documents={documents}
              onAddDocuments={handleAddDocuments}
              onRemoveDocument={handleRemoveDocument}
              onUpdateCategory={handleUpdateCategory}
              onClearDocuments={handleClearDocuments}
              onLoadSampleDeal={handleLoadSampleDeal}
              onRunAudit={() => void handleRunAudit()}
              isAuditing={isAuditing}
            />
          )}

          {activeTab === 'redflags' && (
            <RedFlagsView
              report={report}
              isAuditing={isAuditing}
              hasDocuments={documents.length > 0}
              onGoToDataRoom={() => setActiveTab('dataroom')}
              onRunAudit={() => void handleRunAudit()}
            />
          )}

          {activeTab === 'comparison' && (
            <ComparisonView
              report={report}
              isAuditing={isAuditing}
              hasDocuments={documents.length > 0}
              onGoToDataRoom={() => setActiveTab('dataroom')}
              onRunAudit={() => void handleRunAudit()}
            />
          )}

          {activeTab === 'memo' && (
            <AuditMemoView
              report={report}
              isAuditing={isAuditing}
              hasDocuments={documents.length > 0}
              canExportPdf={Boolean(userAccount?.canExportPdf)}
              whiteLabelBrandName={
                userAccount?.hasWhiteLabel
                  ? userAccount.whiteLabelBrandName
                  : undefined
              }
              onOpenBilling={() => setActiveTab('billing')}
              onGoToDataRoom={() => setActiveTab('dataroom')}
              onRunAudit={() => void handleRunAudit()}
            />
          )}

          {activeTab === 'billing' && (
            <BillingView
              account={userAccount}
              authLoading={!authReady}
              onSignIn={() => void handleSignIn()}
              billingStatus={billingStatus}
              walletConfig={walletConfig}
              ledger={userLedger}
              depositRequests={userDeposits}
              onStartStripeCheckout={handleStartStripeCheckout}
              onSubmitDirectDeposit={handleSubmitDirectDeposit}
              onUpdateWhiteLabelBrand={handleUpdateWhiteLabelBrand}
              checkoutLoadingSku={checkoutLoadingSku}
              billingNotice={billingNotice}
            />
          )}

          {activeTab === 'wallet' && (
            <ReceivingWalletView
              isAdmin={isAdmin}
              adminEmail={authUser?.email || ADMIN_EMAIL}
              billingStatus={billingStatus}
              walletConfig={walletConfig}
              allDeposits={allDeposits}
              merchantLedger={merchantLedger}
              onSaveWalletConfig={handleSaveWalletConfig}
              onApproveDeposit={handleApproveDeposit}
              onRejectDeposit={handleRejectDeposit}
              onRecordPayout={handleRecordPayout}
            />
          )}
        </main>
      </div>
    </div>
  );
}
