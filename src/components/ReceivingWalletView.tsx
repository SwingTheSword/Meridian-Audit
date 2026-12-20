import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  Landmark,
  ShieldAlert,
} from 'lucide-react';
import {
  formatUsdCents,
  type BillingServerStatus,
  type DepositRequest,
  type MerchantLedgerEntry,
  type MerchantWalletConfig,
} from '../types/billing';

interface ReceivingWalletViewProps {
  isAdmin: boolean;
  adminEmail: string;
  billingStatus: BillingServerStatus | null;
  walletConfig: MerchantWalletConfig;
  allDeposits: DepositRequest[];
  merchantLedger: MerchantLedgerEntry[];
  onSaveWalletConfig: (config: Omit<MerchantWalletConfig, 'updatedAtIso'>) => Promise<void>;
  onApproveDeposit: (req: DepositRequest) => Promise<void>;
  onRejectDeposit: (reqId: string) => Promise<void>;
  onRecordPayout: (
    amountCents: number,
    source: 'BANK_PAYOUT' | 'CRYPTO_WITHDRAWAL',
    destination: string,
    referenceId: string,
    note: string,
  ) => Promise<void>;
}

export function ReceivingWalletView({
  isAdmin,
  adminEmail,
  billingStatus,
  walletConfig,
  allDeposits,
  merchantLedger,
  onSaveWalletConfig,
  onApproveDeposit,
  onRejectDeposit,
  onRecordPayout,
}: ReceivingWalletViewProps) {
  const [businessName, setBusinessName] = useState(walletConfig.businessName);
  const [payoutMethodLabel, setPayoutMethodLabel] = useState(walletConfig.payoutMethodLabel);
  const [cryptoWalletAddress, setCryptoWalletAddress] = useState(walletConfig.cryptoWalletAddress);
  const [cryptoNetwork, setCryptoNetwork] = useState(walletConfig.cryptoNetwork);
  const [paymentLinkUrl, setPaymentLinkUrl] = useState(walletConfig.paymentLinkUrl);
  const [payoutInstructions, setPayoutInstructions] = useState(walletConfig.payoutInstructions);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMessage, setConfigMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const [payoutDollars, setPayoutDollars] = useState('');
  const [payoutSource, setPayoutSource] = useState<'BANK_PAYOUT' | 'CRYPTO_WITHDRAWAL'>(
    'BANK_PAYOUT',
  );
  const [payoutDestination, setPayoutDestination] = useState('');
  const [payoutReference, setPayoutReference] = useState('');
  const [payoutNote, setPayoutNote] = useState('');
  const [recordingPayout, setRecordingPayout] = useState(false);
  const [payoutError, setPayoutError] = useState<string | null>(null);

  const [processingDepId, setProcessingDepId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setBusinessName(walletConfig.businessName);
    setPayoutMethodLabel(walletConfig.payoutMethodLabel);
    setCryptoWalletAddress(walletConfig.cryptoWalletAddress);
    setCryptoNetwork(walletConfig.cryptoNetwork);
    setPaymentLinkUrl(walletConfig.paymentLinkUrl);
    setPayoutInstructions(walletConfig.payoutInstructions);
  }, [walletConfig]);

  if (!isAdmin) {
    return (
      <section className="bg-white border border-slate-200 rounded-lg px-6 py-16 text-center">
        <ShieldAlert className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h1 className="text-base font-semibold text-slate-900">Owner Access Required</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
          The Receiving Wallet &amp; Payout Treasury console is restricted to the verified platform
          owner account.
        </p>
      </section>
    );
  }

  const totalIncomingCents = merchantLedger
    .filter((e) => e.direction === 'INCOMING')
    .reduce((sum, e) => sum + e.amountCents, 0);

  const totalPaidOutCents = merchantLedger
    .filter((e) => e.direction === 'PAYOUT')
    .reduce((sum, e) => sum + e.amountCents, 0);

  const availableBalanceCents = Math.max(0, totalIncomingCents - totalPaidOutCents);
  const pendingDeposits = allDeposits.filter((d) => d.status === 'PENDING');
  const pendingCents = pendingDeposits.reduce((sum, d) => sum + d.amountCents, 0);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard denial
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigMessage(null);
    try {
      await onSaveWalletConfig({
        ownerEmail: adminEmail,
        businessName,
        payoutMethodLabel,
        cryptoWalletAddress,
        cryptoNetwork,
        paymentLinkUrl,
        payoutInstructions,
      });
      setConfigMessage({
        type: 'ok',
        text: 'Receiving wallet destinations saved. Customers will now see these details when paying directly.',
      });
    } catch (err) {
      setConfigMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save wallet settings.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handlePayoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayoutError(null);
    const parsedDollars = Number(payoutDollars);
    if (!Number.isFinite(parsedDollars) || parsedDollars <= 0) {
      setPayoutError('Enter a valid payout amount greater than $0.');
      return;
    }
    const cents = Math.round(parsedDollars * 100);
    if (!payoutDestination.trim()) {
      setPayoutError('Enter the receiving bank account label or destination wallet.');
      return;
    }

    setRecordingPayout(true);
    try {
      await onRecordPayout(
        cents,
        payoutSource,
        payoutDestination.trim(),
        payoutReference.trim(),
        payoutNote.trim(),
      );
      setPayoutDollars('');
      setPayoutDestination('');
      setPayoutReference('');
      setPayoutNote('');
    } catch (err) {
      setPayoutError(err instanceof Error ? err.message : 'Unable to record payout.');
    } finally {
      setRecordingPayout(false);
    }
  };

  const handleApprove = async (req: DepositRequest) => {
    setProcessingDepId(req.id);
    try {
      await onApproveDeposit(req);
    } finally {
      setProcessingDepId(null);
    }
  };

  const handleReject = async (reqId: string) => {
    setProcessingDepId(reqId);
    try {
      await onRejectDeposit(reqId);
    } finally {
      setProcessingDepId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Treasury Balance Strip */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Receiving Wallet &amp; Payout Treasury
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              <span>Owner Account: {adminEmail}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>
                Stripe Card Checkout:{' '}
                {billingStatus?.stripeConfigured ? 'Live / Connected' : 'Awaiting Secret Key'}
              </span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Total Funds Received</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
              {formatUsdCents(totalIncomingCents)}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Available Wallet Balance</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {formatUsdCents(availableBalanceCents)}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Total Paid Out</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-slate-700 mt-1">
              {formatUsdCents(totalPaidOutCents)}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-slate-500">Pending Wallet Deposits</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-amber-700 mt-1">
              {pendingDeposits.length} ({formatUsdCents(pendingCents)})
            </p>
          </div>
        </div>
      </section>

      {/* Two-Column Receiving Destinations + Stripe Bank Settlement Setup */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Configure Direct Receiving Wallet */}
        <section className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
            01. Receiving Wallet Destinations
          </h2>
          <p className="text-xs text-slate-600 mt-3 leading-relaxed">
            Set the crypto wallet address (USDC on Base/Ethereum/Polygon/Solana) or external
            payment link where you want to receive direct customer funds.
          </p>

          <form onSubmit={handleSaveConfig} className="space-y-4 mt-4 flex-1 flex flex-col">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="wallet-biz-name"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Payee / Business Name
                </label>
                <input
                  id="wallet-biz-name"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="wallet-network"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Wallet Network / Asset
                </label>
                <select
                  id="wallet-network"
                  value={cryptoNetwork}
                  onChange={(e) => setCryptoNetwork(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
                >
                  <option value="Base / Ethereum (USDC)">Base / Ethereum (USDC)</option>
                  <option value="Polygon (USDC)">Polygon (USDC)</option>
                  <option value="Solana (USDC)">Solana (USDC)</option>
                  <option value="Ethereum Mainnet (ETH / USDC)">Ethereum Mainnet (ETH / USDC)</option>
                  <option value="Bitcoin (BTC)">Bitcoin (BTC)</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="wallet-crypto-addr"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Receiving Wallet Address (Public Address)
              </label>
              <div className="flex gap-2">
                <input
                  id="wallet-crypto-addr"
                  type="text"
                  value={cryptoWalletAddress}
                  onChange={(e) => setCryptoWalletAddress(e.target.value)}
                  placeholder="0x... or Solana wallet address"
                  className="flex-1 px-3 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
                />
                {cryptoWalletAddress && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(cryptoWalletAddress, 'addr')}
                    className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'addr' ? 'Copied' : 'Copy'}
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="wallet-payment-link"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Direct Payment Link (Optional — Stripe Payment Link / PayPal.me / Wise)
              </label>
              <input
                id="wallet-payment-link"
                type="url"
                value={paymentLinkUrl}
                onChange={(e) => setPaymentLinkUrl(e.target.value)}
                placeholder="https://buy.stripe.com/..."
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="wallet-method-label"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Payout Method Label
              </label>
              <input
                id="wallet-method-label"
                type="text"
                value={payoutMethodLabel}
                onChange={(e) => setPayoutMethodLabel(e.target.value)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="wallet-instructions"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Customer Payment Instructions
              </label>
              <textarea
                id="wallet-instructions"
                rows={3}
                value={payoutInstructions}
                onChange={(e) => setPayoutInstructions(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
              />
            </div>

            {configMessage && (
              <p
                className={`text-xs ${
                  configMessage.type === 'ok' ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {configMessage.text}
              </p>
            )}

            <div className="pt-2 mt-auto">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40"
              >
                {savingConfig ? 'Saving Destinations...' : 'Save Receiving Wallet'}
              </button>
            </div>
          </form>
        </section>

        {/* Stripe Automated Card Settlement & Bank Payouts */}
        <section className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
              02. Stripe Card Settlement &amp; Bank Payouts
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Connect your Stripe account in <strong>Settings &gt; Secrets</strong> so card
              payments for Pro/Business plans and Credit Packs settle automatically into your
              linked bank account.
            </p>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-md text-xs">
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-mono text-slate-700">STRIPE_SECRET_KEY</span>
                <span
                  className={
                    billingStatus?.stripeConfigured
                      ? 'text-emerald-700 font-semibold'
                      : 'text-amber-700 font-semibold'
                  }
                >
                  {billingStatus?.stripeConfigured ? 'Configured' : 'Not Set'}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-mono text-slate-700">STRIPE_WEBHOOK_SECRET</span>
                <span
                  className={
                    billingStatus?.webhookConfigured
                      ? 'text-emerald-700 font-semibold'
                      : 'text-amber-700 font-semibold'
                  }
                >
                  {billingStatus?.webhookConfigured ? 'Configured' : 'Not Set'}
                </span>
              </div>
            </div>

            {billingStatus?.webhookUrl && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-700">
                  Stripe Webhook Endpoint URL
                </p>
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
                  <code className="text-xs font-mono text-slate-800 break-all flex-1">
                    {billingStatus.webhookUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopy(billingStatus.webhookUrl, 'webhook')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'webhook' ? (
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
                <p className="text-[11px] text-slate-500">
                  Subscribe to <code className="font-mono">checkout.session.completed</code> and{' '}
                  <code className="font-mono">invoice.payment_succeeded</code> in Stripe Developers
                  &gt; Webhooks.
                </p>
              </div>
            )}
          </div>

          {/* Record Owner Payout / Bank Withdrawal */}
          <form
            onSubmit={handlePayoutSubmit}
            className="pt-5 border-t border-slate-200 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Landmark className="w-4 h-4 text-slate-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                Record Payout / Withdrawal
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="payout-amount"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Amount (USD)
                </label>
                <input
                  id="payout-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={payoutDollars}
                  onChange={(e) => setPayoutDollars(e.target.value)}
                  placeholder="250.00"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="payout-channel"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Channel
                </label>
                <select
                  id="payout-channel"
                  value={payoutSource}
                  onChange={(e) =>
                    setPayoutSource(e.target.value as 'BANK_PAYOUT' | 'CRYPTO_WITHDRAWAL')
                  }
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
                >
                  <option value="BANK_PAYOUT">Bank Account Payout</option>
                  <option value="CRYPTO_WITHDRAWAL">Crypto Wallet Withdrawal</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={payoutDestination}
                onChange={(e) => setPayoutDestination(e.target.value)}
                placeholder="Destination (e.g., Chase Checking ••4812)"
                aria-label="Payout destination"
                className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
              />
              <input
                type="text"
                value={payoutReference}
                onChange={(e) => setPayoutReference(e.target.value)}
                placeholder="Transfer ID / Tx Hash (Optional)"
                aria-label="Payout reference"
                className="w-full px-3 py-2 text-xs font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
              />
            </div>

            <input
              type="text"
              value={payoutNote}
              onChange={(e) => setPayoutNote(e.target.value)}
              placeholder="Memo / note (Optional)"
              aria-label="Payout note"
              className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900"
            />

            {payoutError && <p className="text-xs text-red-700">{payoutError}</p>}

            <button
              type="submit"
              disabled={recordingPayout}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40"
            >
              {recordingPayout ? 'Recording...' : 'Log Payout Entry'}
            </button>
          </form>
        </section>
      </div>

      {/* Pending Direct Wallet Deposits Queue */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            03. Direct Wallet Deposit Verification Queue ({pendingDeposits.length} Pending)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Verify received USDC or wire transfers before approving. Approving atomically credits
            the customer&apos;s balance and posts the revenue to your Receiving Wallet ledger.
          </p>
        </div>

        {allDeposits.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No direct wallet deposits submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-3 px-6">Submitted</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Package</th>
                  <th className="py-3 px-4">Payment Proof / Tx Hash</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {allDeposits.map((dep) => {
                  const busy = processingDepId === dep.id;
                  return (
                    <tr key={dep.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-6 text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        {new Date(dep.createdAtIso).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-900">{dep.userEmail}</td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-medium text-slate-900">{dep.itemLabel}</p>
                        <p className="text-[11px] text-slate-500">
                          {dep.creditsRequested > 0 ? `+${dep.creditsRequested} credits` : dep.targetPlan}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-mono text-slate-800 break-all max-w-xs">
                          {dep.paymentReference}
                        </p>
                        {dep.senderNote && (
                          <p className="text-[11px] text-slate-500 mt-0.5">{dep.senderNote}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatUsdCents(dep.amountCents)}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        {dep.status === 'PENDING' ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleApprove(dep)}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 disabled:opacity-40"
                            >
                              {busy ? 'Working...' : 'Approve & Credit'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleReject(dep.id)}
                              className="px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded hover:bg-red-50 disabled:opacity-40"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`text-xs font-semibold ${
                              dep.status === 'APPROVED' ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {dep.status}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Owner Receiving Wallet Ledger */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            04. Receiving Wallet &amp; Payout Ledger ({merchantLedger.length})
          </h2>
        </div>

        {merchantLedger.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Incoming Stripe Checkout revenue, approved direct wallet deposits, and recorded payouts
            will appear here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-3 px-6">Timestamp</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Destination / Source</th>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-6 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {merchantLedger.map((entry) => {
                  const isIncoming = entry.direction === 'INCOMING';
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-6 text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        {new Date(entry.createdAtIso).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            isIncoming ? 'text-emerald-700' : 'text-slate-700'
                          }`}
                        >
                          {isIncoming ? (
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          )}
                          {isIncoming ? 'Received' : 'Payout'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-900">{entry.description}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {entry.destination || entry.source}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-500 truncate max-w-[160px]">
                        {entry.referenceId}
                      </td>
                      <td
                        className={`py-3 px-6 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                          isIncoming ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {isIncoming ? '+' : '-'}
                        {formatUsdCents(entry.amountCents)}
                      </td>
                    </tr>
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
