import React, { useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Wallet,
  AlertCircle,
  X,
} from 'lucide-react';
import {
  formatUsdCents,
  PRICING_CATALOG,
  type BillingServerStatus,
  type CatalogItem,
  type CreditLedgerEntry,
  type DepositRequest,
  type MerchantWalletConfig,
  type UserAccount,
} from '../types/billing';

interface BillingViewProps {
  account: UserAccount | null;
  authLoading: boolean;
  onSignIn: () => void;
  billingStatus: BillingServerStatus | null;
  walletConfig: MerchantWalletConfig;
  ledger: CreditLedgerEntry[];
  depositRequests: DepositRequest[];
  onStartStripeCheckout: (item: CatalogItem) => Promise<void>;
  onSubmitDirectDeposit: (
    item: CatalogItem,
    paymentReference: string,
    senderNote: string,
  ) => Promise<void>;
  onUpdateWhiteLabelBrand: (brandName: string) => Promise<void>;
  checkoutLoadingSku: string | null;
  billingNotice: { type: 'success' | 'error'; message: string } | null;
}

const DEPOSIT_STATUS_STYLES: Record<DepositRequest['status'], string> = {
  PENDING: 'text-amber-700 font-semibold',
  APPROVED: 'text-emerald-700 font-semibold',
  REJECTED: 'text-red-700 font-semibold',
};

export function BillingView({
  account,
  authLoading,
  onSignIn,
  billingStatus,
  walletConfig,
  ledger,
  depositRequests,
  onStartStripeCheckout,
  onSubmitDirectDeposit,
  onUpdateWhiteLabelBrand,
  checkoutLoadingSku,
  billingNotice,
}: BillingViewProps) {
  const [selectedDirectItem, setSelectedDirectItem] = useState<CatalogItem | null>(null);
  const [paymentReference, setPaymentReference] = useState('');
  const [senderNote, setSenderNote] = useState('');
  const [submittingDeposit, setSubmittingDeposit] = useState(false);
  const [depositError, setDepositError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [brandInput, setBrandInput] = useState(account?.whiteLabelBrandName || '');
  const [savingBrand, setSavingBrand] = useState(false);

  const handleCopy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDirectItem) return;
    if (paymentReference.trim().length < 3) {
      setDepositError('Enter a valid transaction hash, wire ID, or payment receipt reference.');
      return;
    }
    setSubmittingDeposit(true);
    setDepositError(null);
    try {
      await onSubmitDirectDeposit(selectedDirectItem, paymentReference.trim(), senderNote.trim());
      setPaymentReference('');
      setSenderNote('');
      setSelectedDirectItem(null);
    } catch (err) {
      setDepositError(
        err instanceof Error ? err.message : 'Unable to submit payment proof.',
      );
    } finally {
      setSubmittingDeposit(false);
    }
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBrand(true);
    try {
      await onUpdateWhiteLabelBrand(brandInput);
    } finally {
      setSavingBrand(false);
    }
  };

  if (authLoading) {
    return (
      <section className="bg-white border border-slate-200 rounded-lg p-8 animate-pulse space-y-4">
        <div className="h-6 w-52 bg-slate-200 rounded" />
        <div className="h-4 w-96 bg-slate-200 rounded" />
      </section>
    );
  }

  if (!account) {
    return (
      <section className="bg-white border border-slate-200 rounded-lg px-6 py-16 text-center">
        <CreditCard className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h1 className="text-base font-semibold text-slate-900">
          Sign In to Manage Audit Credits &amp; Plans
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
          New accounts automatically receive 3 free M&amp;A Audit Credits upon sign-in. Upgrade to a
          monthly plan or purchase pay-per-use credit packs anytime.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-6 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
        >
          Sign In with Google (3 Free Credits)
        </button>
      </section>
    );
  }

  const subscriptions = PRICING_CATALOG.filter((i) => i.category === 'subscription');
  const creditPacks = PRICING_CATALOG.filter((i) => i.category === 'credit_pack');
  const enterpriseAddons = PRICING_CATALOG.filter((i) => i.category === 'enterprise_addon');

  const renderPurchaseControls = (item: CatalogItem) => {
    const isBusy = checkoutLoadingSku === item.sku;
    const isCurrentPlan =
      item.targetPlan !== 'NONE' && account.plan === item.targetPlan;
    const alreadyOwnedWhiteLabel =
      item.grantsWhiteLabel && account.hasWhiteLabel;

    if (isCurrentPlan || alreadyOwnedWhiteLabel) {
      return (
        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs font-semibold text-emerald-700">
          <span>Active Entitlement</span>
          <Check className="w-4 h-4" />
        </div>
      );
    }

    return (
      <div className="pt-4 border-t border-slate-200 space-y-2">
        <button
          type="button"
          disabled={Boolean(checkoutLoadingSku)}
          onClick={() => void onStartStripeCheckout(item)}
          className="w-full px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors disabled:opacity-40 whitespace-nowrap"
        >
          {isBusy
            ? 'Opening Checkout...'
            : billingStatus?.stripeConfigured
              ? `Pay ${formatUsdCents(item.priceCents)} with Card`
              : `Stripe Card Checkout (${formatUsdCents(item.priceCents)})`}
        </button>
        <button
          type="button"
          disabled={Boolean(checkoutLoadingSku)}
          onClick={() => {
            setSelectedDirectItem(item);
            setDepositError(null);
          }}
          className="w-full px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          Pay via Receiving Wallet
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {billingNotice && (
        <div
          role="status"
          className={`bg-white border rounded-lg px-5 py-4 text-sm flex items-start gap-3 ${
            billingNotice.type === 'success'
              ? 'border-emerald-300 text-emerald-900'
              : 'border-red-300 text-red-900'
          }`}
        >
          <AlertCircle
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              billingNotice.type === 'success' ? 'text-emerald-700' : 'text-red-700'
            }`}
          />
          <span>{billingNotice.message}</span>
        </div>
      )}

      {/* Account Wallet & Entitlements Summary Strip */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Billing &amp; Audit Credit Wallet
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              <span>{account.email}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Standard Audit: 1 Credit</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Deep Diligence Audit: 2 Credits</span>
            </p>
          </div>
          <div className="text-xs text-slate-600">
            <span>PDF Export: {account.canExportPdf ? 'Enabled' : 'Pro / Business'}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Team Access: {account.canInviteTeam ? 'Enabled' : 'Business'}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Current Plan</p>
            <p className="text-xl font-semibold text-slate-900 mt-1">{account.plan}</p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Audit Credit Balance</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {account.plan === 'BUSINESS' ? 'Unlimited' : `${account.creditBalance} credits`}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Total Audits Completed</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {account.totalAuditsRun}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">White-Label Branding</p>
            <p className="text-xl font-semibold text-slate-900 mt-1">
              {account.hasWhiteLabel ? 'Active' : 'Not Active'}
            </p>
          </div>
        </div>
      </section>

      {/* Direct Wallet Payment Drawer (Inline when a user clicks "Pay via Receiving Wallet") */}
      {selectedDirectItem && (
        <section className="bg-white border border-slate-900 rounded-lg overflow-hidden">
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Direct Wallet Transfer — {selectedDirectItem.name} (
                {formatUsdCents(selectedDirectItem.priceCents)})
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Send funds directly to the merchant receiving wallet below, then submit your
                transaction hash or payment receipt reference for instant credit approval.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDirectItem(null)}
              aria-label="Close direct payment panel"
              className="p-1.5 text-slate-500 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Payee / Beneficiary</p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">
                  {walletConfig.businessName} · {walletConfig.payoutMethodLabel}
                </p>
              </div>

              {walletConfig.cryptoWalletAddress ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-slate-500">
                    Receiving Wallet Address ({walletConfig.cryptoNetwork || 'USDC'})
                  </p>
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
                    <code className="text-xs font-mono text-slate-900 break-all flex-1">
                      {walletConfig.cryptoWalletAddress}
                    </code>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(walletConfig.cryptoWalletAddress, 'crypto')
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0"
                    >
                      {copiedField === 'crypto' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-3">
                  The platform owner has not entered a crypto wallet address yet. You may still use
                  an external payment link if provided or submit a wire/invoice confirmation ID.
                </p>
              )}

              {walletConfig.paymentLinkUrl && (
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">
                    External Payment Link
                  </p>
                  <a
                    href={walletConfig.paymentLinkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline break-all"
                  >
                    <span>{walletConfig.paymentLinkUrl}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
              )}

              {walletConfig.payoutInstructions && (
                <div>
                  <p className="text-xs font-medium text-slate-500">Payment Instructions</p>
                  <p className="text-xs text-slate-700 leading-relaxed mt-1">
                    {walletConfig.payoutInstructions}
                  </p>
                </div>
              )}
            </div>

            <form onSubmit={handleDirectSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="payment-ref-input"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Transaction Hash / Payment Receipt ID
                </label>
                <input
                  id="payment-ref-input"
                  type="text"
                  required
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="e.g., 0x8f3a...91c2 or Wire Ref #48219"
                  className="w-full px-3.5 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="sender-note-input"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Sender Address or Note (Optional)
                </label>
                <input
                  id="sender-note-input"
                  type="text"
                  value={senderNote}
                  onChange={(e) => setSenderNote(e.target.value)}
                  placeholder="e.g., Sent 20 USDC on Base from 0x12...89"
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
                />
              </div>

              {depositError && (
                <p className="text-xs text-red-700">{depositError}</p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedDirectItem(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingDeposit}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40"
                >
                  {submittingDeposit ? 'Submitting...' : 'Submit Payment Proof'}
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {/* 01. Recurring Subscription Plans */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            01. Monthly Platform Subscriptions
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Predictable monthly access with automatic credit allowance or unlimited audit throughput.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {subscriptions.map((item) => (
            <div
              key={item.sku}
              className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6"
            >
              <div className="space-y-4">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-base font-semibold text-slate-900">{item.name}</h3>
                  <div className="text-right shrink-0">
                    <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                      {formatUsdCents(item.priceCents)}
                    </span>
                    <span className="text-xs text-slate-500 ml-1">{item.intervalLabel}</span>
                  </div>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{item.summary}</p>
                <ul className="space-y-2 text-xs text-slate-700 pt-2 border-t border-slate-100">
                  {item.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-slate-900 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {renderPurchaseControls(item)}
            </div>
          ))}
        </div>
      </section>

      {/* 02. Pay-Per-Use Credit Packs */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            02. One-Time Audit Credit Packs (Pay-Per-Use)
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Non-expiring top-up credits for teams exceeding their monthly limit or running ad-hoc
            acquisitions. Standard Scan = 1 credit; Deep Diligence Audit = 2 credits.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {creditPacks.map((item) => (
            <div
              key={item.sku}
              className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6"
            >
              <div className="space-y-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-base font-semibold text-slate-900">{item.name}</h3>
                  <span className="text-xl font-semibold font-mono tabular-nums text-slate-900 shrink-0">
                    {formatUsdCents(item.priceCents)}
                  </span>
                </div>
                <p className="text-xs font-mono text-slate-500 tabular-nums">
                  {item.creditsIncluded} Audit Credits · {item.intervalLabel}
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">{item.summary}</p>
                <ul className="space-y-2 text-xs text-slate-700 pt-2 border-t border-slate-100">
                  {item.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-slate-900 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {renderPurchaseControls(item)}
            </div>
          ))}
        </div>
      </section>

      {/* 03. Enterprise Add-on & White-Label Settings */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          03. Enterprise White-Label Add-On
        </h2>
        {enterpriseAddons.map((item) => (
          <div
            key={item.sku}
            className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
          >
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-baseline gap-3">
                <h3 className="text-base font-semibold text-slate-900">{item.name}</h3>
                <span className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                  {formatUsdCents(item.priceCents)}
                </span>
                <span className="text-xs text-slate-500">{item.intervalLabel}</span>
              </div>
              <p className="text-sm text-slate-600">{item.summary}</p>
              <p className="text-xs text-slate-500">
                {item.features.join(' · ')}
              </p>
            </div>
            <div className="w-full lg:w-64 shrink-0">
              {renderPurchaseControls(item)}
            </div>
          </div>
        ))}

        {account.hasWhiteLabel && (
          <form
            onSubmit={handleSaveBrand}
            className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-end gap-4"
          >
            <div className="flex-1">
              <label
                htmlFor="white-label-brand"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Custom Advisory Firm Name (Printed on Audit Memorandums)
              </label>
              <input
                id="white-label-brand"
                type="text"
                value={brandInput}
                onChange={(e) => setBrandInput(e.target.value)}
                placeholder="e.g., Sterling & Vance M&A Advisory"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={savingBrand}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              {savingBrand ? 'Saving...' : 'Save Branding'}
            </button>
          </form>
        )}
      </section>

      {/* Submitted Direct Wallet Deposits */}
      {depositRequests.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Direct Wallet Payment Submissions ({depositRequests.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-3 px-6">Date</th>
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4">Reference / Tx Hash</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {depositRequests.map((req) => (
                  <tr key={req.id}>
                    <td className="py-3 px-6 text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(req.createdAtIso).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{req.itemLabel}</td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-700 break-all max-w-xs">
                      {req.paymentReference}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-900 tabular-nums whitespace-nowrap">
                      {formatUsdCents(req.amountCents)}
                    </td>
                    <td
                      className={`py-3 px-6 text-right text-xs whitespace-nowrap ${
                        DEPOSIT_STATUS_STYLES[req.status]
                      }`}
                    >
                      {req.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Personal Credit Ledger */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Credit &amp; Audit Usage Ledger
          </h2>
        </div>
        {ledger.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            <Wallet className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            No ledger activity recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-3 px-6">Timestamp</th>
                  <th className="py-3 px-4">Activity</th>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4 text-right">Amount Paid</th>
                  <th className="py-3 px-6 text-right">Credit Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {ledger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(entry.createdAtIso).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-slate-900">{entry.description}</td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-500 truncate max-w-[180px]">
                      {entry.referenceId || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {entry.amountCents > 0 ? formatUsdCents(entry.amountCents) : '—'}
                    </td>
                    <td
                      className={`py-3 px-6 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                        entry.creditsDelta > 0
                          ? 'text-emerald-700'
                          : entry.creditsDelta < 0
                            ? 'text-slate-900'
                            : 'text-slate-500'
                      }`}
                    >
                      {entry.creditsDelta > 0
                        ? `+${entry.creditsDelta}`
                        : entry.creditsDelta === 0
                          ? '0 (Plan)'
                          : `${entry.creditsDelta}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
