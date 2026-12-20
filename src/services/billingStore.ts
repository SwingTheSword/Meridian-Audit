import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { AuditReport } from '../types/audit';
import {
  ADMIN_EMAIL,
  AUDIT_CREDIT_COSTS,
  type AuditType,
  type CatalogItem,
  type CatalogSku,
  type CreditLedgerEntry,
  type DepositRequest,
  type MerchantLedgerEntry,
  type MerchantWalletConfig,
  type SavedAuditRecord,
  type UserAccount,
  type VerifiedStripeSession,
} from '../types/billing';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function makeDocId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export const DEFAULT_MERCHANT_WALLET_CONFIG: MerchantWalletConfig = {
  ownerEmail: ADMIN_EMAIL,
  businessName: 'Meridian Audit Advisory',
  payoutMethodLabel: 'Stripe Bank Payouts + Direct USDC Receiving Wallet',
  cryptoWalletAddress: '',
  cryptoNetwork: 'Base / Ethereum (USDC)',
  paymentLinkUrl: '',
  payoutInstructions:
    'Send funds via Stripe card checkout for automatic instant credits, or transfer USDC / wire to the receiving address above and submit your transaction hash for approval.',
};

export async function ensureUserAccount(user: User): Promise<UserAccount> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserAccount;
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Auditor').slice(0, 120);
    const email = (user.email || '').slice(0, 254);

    const newAccount: UserAccount = {
      uid: user.uid,
      email,
      displayName,
      plan: 'FREE',
      creditBalance: 3, // Freemium Hook: 3 free audit credits upon sign-up
      canExportPdf: false,
      canInviteTeam: false,
      hasWhiteLabel: false,
      totalAuditsRun: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(userRef, newAccount);

    const ledgerId = makeDocId('signup');
    const ledgerRef = doc(db, 'users', user.uid, 'ledger', ledgerId);
    batch.set(ledgerRef, {
      userId: user.uid,
      type: 'SIGNUP_BONUS',
      creditsDelta: 3,
      amountCents: 0,
      description: 'Welcome bonus — 3 free M&A Audit Credits',
      auditType: 'NONE',
      referenceId: 'FREEMIUM_SIGNUP',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      ...newAccount,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserAccount(
  uid: string,
  onData: (account: UserAccount | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  return onSnapshot(
    userRef,
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserAccount) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    },
  );
}

export async function loadUserLedger(uid: string): Promise<CreditLedgerEntry[]> {
  const path = `users/${uid}/ledger`;
  try {
    const q = query(
      collection(db, 'users', uid, 'ledger'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || uid),
        type: data.type,
        creditsDelta: Number(data.creditsDelta || 0),
        amountCents: Number(data.amountCents || 0),
        description: String(data.description || ''),
        auditType: data.auditType || 'NONE',
        referenceId: String(data.referenceId || ''),
        createdAtIso: toIsoString(data.createdAt),
      } as CreditLedgerEntry;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadUserAudits(uid: string): Promise<SavedAuditRecord[]> {
  const path = `users/${uid}/audits`;
  try {
    const q = query(
      collection(db, 'users', uid, 'audits'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || uid),
        dealName: String(data.dealName || ''),
        auditType: (data.auditType === 'DEEP' ? 'DEEP' : 'BASIC') as AuditType,
        creditsCharged: Number(data.creditsCharged || 0),
        documentCount: Number(data.documentCount || 0),
        redFlagCount: Number(data.redFlagCount || 0),
        executiveVerdict: String(data.executiveVerdict || ''),
        totalQuantifiedExposure: String(data.totalQuantifiedExposure || ''),
        report: data.report as AuditReport,
        createdAtIso: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteSavedAudit(uid: string, auditId: string): Promise<void> {
  const path = `users/${uid}/audits/${auditId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'audits', auditId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Atomic Credit Guard + Audit Persistence:
 * Verifies entitlement / creditBalance in a Firestore transaction to prevent race conditions,
 * deducts 1 credit (BASIC) or 2 credits (DEEP) — or 0 credits on BUSINESS unlimited plan —
 * appends an AUDIT_DEBIT ledger record, and persists the full AuditReport.
 */
export async function commitAuditDebitAndSaveReport(
  uid: string,
  auditType: AuditType,
  report: AuditReport,
  documentCount: number,
): Promise<{ creditsCharged: number; savedRecord: SavedAuditRecord }> {
  const cost = AUDIT_CREDIT_COSTS[auditType];
  const userRef = doc(db, 'users', uid);
  const auditId = makeDocId('audit');
  const ledgerId = makeDocId('debit');

  let creditsCharged = cost;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error('User account record not found.');
      }
      const userData = snap.data() as UserAccount;
      const isUnlimited = userData.plan === 'BUSINESS';
      creditsCharged = isUnlimited ? 0 : cost;

      if (!isUnlimited && userData.creditBalance < cost) {
        throw new Error('INSUFFICIENT_CREDITS');
      }

      const nextBalance = isUnlimited
        ? userData.creditBalance
        : userData.creditBalance - cost;

      tx.update(userRef, {
        creditBalance: nextBalance,
        totalAuditsRun: (userData.totalAuditsRun || 0) + 1,
        updatedAt: serverTimestamp(),
      });

      const ledgerRef = doc(db, 'users', uid, 'ledger', ledgerId);
      tx.set(ledgerRef, {
        userId: uid,
        type: 'AUDIT_DEBIT',
        creditsDelta: -creditsCharged,
        amountCents: 0,
        description: `${auditType === 'DEEP' ? 'Deep Diligence Audit' : 'Standard Audit'} — ${report.dealName}`.slice(0, 240),
        auditType,
        referenceId: auditId,
        createdAt: serverTimestamp(),
      });

      const auditRef = doc(db, 'users', uid, 'audits', auditId);
      tx.set(auditRef, {
        userId: uid,
        dealName: report.dealName.slice(0, 160),
        auditType,
        creditsCharged,
        documentCount: Math.max(1, Math.min(25, documentCount)),
        redFlagCount: report.redFlags.length,
        executiveVerdict: report.executiveVerdict.slice(0, 120),
        totalQuantifiedExposure: (report.totalQuantifiedExposure || '').slice(0, 240),
        report,
        createdAt: serverTimestamp(),
      });
    });

    return {
      creditsCharged,
      savedRecord: {
        id: auditId,
        userId: uid,
        dealName: report.dealName,
        auditType,
        creditsCharged,
        documentCount,
        redFlagCount: report.redFlags.length,
        executiveVerdict: report.executiveVerdict,
        totalQuantifiedExposure: report.totalQuantifiedExposure,
        report,
        createdAtIso: new Date().toISOString(),
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'INSUFFICIENT_CREDITS') {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function fulfillVerifiedStripePurchase(
  account: UserAccount,
  verified: VerifiedStripeSession,
): Promise<{ alreadyFulfilled: boolean }> {
  const receiptPath = `paymentReceipts/${verified.sessionId}`;
  const receiptRef = doc(db, 'paymentReceipts', verified.sessionId);

  try {
    const existingReceipt = await getDoc(receiptRef);
    if (existingReceipt.exists()) {
      return { alreadyFulfilled: true };
    }

    const userRef = doc(db, 'users', account.uid);
    const ledgerRef = doc(db, 'users', account.uid, 'ledger', makeDocId('stripe'));
    const merchantEntryRef = doc(db, 'merchantLedger', makeDocId('in_stripe'));

    const nextPlan =
      verified.targetPlan !== 'NONE' ? verified.targetPlan : account.plan;
    const nextCanExportPdf =
      account.canExportPdf ||
      nextPlan === 'PRO' ||
      nextPlan === 'BUSINESS' ||
      verified.grantsWhiteLabel;
    const nextCanInviteTeam =
      account.canInviteTeam || nextPlan === 'BUSINESS';
    const nextHasWhiteLabel =
      account.hasWhiteLabel || verified.grantsWhiteLabel;

    const batch = writeBatch(db);

    batch.set(receiptRef, {
      userId: account.uid,
      stripeSessionId: verified.sessionId,
      sku: verified.sku,
      amountCents: verified.amountCents,
      creditsGranted: verified.creditsGranted,
      createdAt: serverTimestamp(),
    });

    const userUpdate: Record<string, unknown> = {
      plan: nextPlan,
      creditBalance: account.creditBalance + verified.creditsGranted,
      lastStripeSessionId: verified.sessionId,
      canExportPdf: nextCanExportPdf,
      canInviteTeam: nextCanInviteTeam,
      hasWhiteLabel: nextHasWhiteLabel,
      updatedAt: serverTimestamp(),
    };
    if (verified.stripeCustomerId) {
      userUpdate.stripeCustomerId = verified.stripeCustomerId.slice(0, 128);
    }
    if (verified.subscriptionId) {
      userUpdate.subscriptionId = verified.subscriptionId.slice(0, 128);
    }

    batch.update(userRef, userUpdate);

    batch.set(ledgerRef, {
      userId: account.uid,
      type: verified.targetPlan !== 'NONE' ? 'SUBSCRIPTION_GRANT' : 'CREDIT_PURCHASE',
      creditsDelta: verified.creditsGranted,
      amountCents: verified.amountCents,
      description: `Stripe Checkout — ${verified.itemLabel}`.slice(0, 240),
      auditType: 'NONE',
      referenceId: verified.sessionId.slice(0, 160),
      createdAt: serverTimestamp(),
    });

    batch.set(merchantEntryRef, {
      direction: 'INCOMING',
      source: 'STRIPE_CHECKOUT',
      amountCents: verified.amountCents,
      currency: 'USD',
      sku: verified.sku,
      description: `${verified.itemLabel} (${account.email})`.slice(0, 240),
      payerUid: account.uid,
      payerEmail: account.email,
      referenceId: verified.sessionId.slice(0, 160),
      destination: 'Stripe Merchant Balance',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return { alreadyFulfilled: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, receiptPath);
  }
}

export async function updateWhiteLabelBrand(uid: string, brandName: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await setDoc(
      doc(db, 'users', uid),
      {
        whiteLabelBrandName: brandName.trim().slice(0, 100),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Merchant Receiving Wallet Configuration & Deposit Requests ---

export async function loadMerchantWalletConfig(): Promise<MerchantWalletConfig> {
  const path = 'walletConfig/merchant';
  try {
    const snap = await getDoc(doc(db, 'walletConfig', 'merchant'));
    if (!snap.exists()) {
      return DEFAULT_MERCHANT_WALLET_CONFIG;
    }
    const data = snap.data();
    return {
      ownerEmail: String(data.ownerEmail || ADMIN_EMAIL),
      businessName: String(data.businessName || DEFAULT_MERCHANT_WALLET_CONFIG.businessName),
      payoutMethodLabel: String(
        data.payoutMethodLabel || DEFAULT_MERCHANT_WALLET_CONFIG.payoutMethodLabel,
      ),
      cryptoWalletAddress: String(data.cryptoWalletAddress || ''),
      cryptoNetwork: String(data.cryptoNetwork || DEFAULT_MERCHANT_WALLET_CONFIG.cryptoNetwork),
      paymentLinkUrl: String(data.paymentLinkUrl || ''),
      payoutInstructions: String(
        data.payoutInstructions || DEFAULT_MERCHANT_WALLET_CONFIG.payoutInstructions,
      ),
      updatedAtIso: toIsoString(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveMerchantWalletConfig(
  config: Omit<MerchantWalletConfig, 'updatedAtIso'>,
): Promise<void> {
  const path = 'walletConfig/merchant';
  const cleanUrl = config.paymentLinkUrl.trim();
  if (cleanUrl && !cleanUrl.startsWith('https://')) {
    throw new Error('Payment link URL must begin with https://');
  }
  try {
    await setDoc(doc(db, 'walletConfig', 'merchant'), {
      ownerEmail: config.ownerEmail.trim().slice(0, 254),
      businessName: config.businessName.trim().slice(0, 120) || 'Meridian Audit Advisory',
      payoutMethodLabel:
        config.payoutMethodLabel.trim().slice(0, 120) || 'Stripe + Direct Wallet',
      cryptoWalletAddress: config.cryptoWalletAddress.trim().slice(0, 128),
      cryptoNetwork: config.cryptoNetwork.trim().slice(0, 64),
      paymentLinkUrl: cleanUrl.slice(0, 256),
      payoutInstructions: config.payoutInstructions.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitDirectWalletDeposit(
  account: UserAccount,
  item: CatalogItem,
  paymentReference: string,
  senderNote: string,
): Promise<void> {
  const reqId = makeDocId('dep');
  const path = `depositRequests/${reqId}`;
  try {
    await setDoc(doc(db, 'depositRequests', reqId), {
      userId: account.uid,
      userEmail: account.email,
      sku: item.sku,
      itemLabel: item.name.slice(0, 120),
      amountCents: item.priceCents,
      creditsRequested: item.creditsIncluded,
      targetPlan: item.targetPlan,
      grantsWhiteLabel: item.grantsWhiteLabel,
      paymentReference: paymentReference.trim().slice(0, 200),
      senderNote: senderNote.trim().slice(0, 300),
      status: 'PENDING',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapDepositDoc(id: string, data: Record<string, unknown>): DepositRequest {
  return {
    id,
    userId: String(data.userId || ''),
    userEmail: String(data.userEmail || ''),
    sku: String(data.sku || 'PACK_3') as CatalogSku,
    itemLabel: String(data.itemLabel || ''),
    amountCents: Number(data.amountCents || 0),
    creditsRequested: Number(data.creditsRequested || 0),
    targetPlan: (data.targetPlan || 'NONE') as 'NONE' | 'PRO' | 'BUSINESS',
    grantsWhiteLabel: Boolean(data.grantsWhiteLabel),
    paymentReference: String(data.paymentReference || ''),
    senderNote: String(data.senderNote || ''),
    status: (data.status || 'PENDING') as DepositRequest['status'],
    reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
    createdAtIso: toIsoString(data.createdAt),
    updatedAtIso: toIsoString(data.updatedAt),
  };
}

export async function loadUserDepositRequests(uid: string): Promise<DepositRequest[]> {
  const path = 'depositRequests';
  try {
    const q = query(
      collection(db, 'depositRequests'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDepositDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAllDepositRequests(): Promise<DepositRequest[]> {
  const path = 'depositRequests';
  try {
    const q = query(
      collection(db, 'depositRequests'),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDepositDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function approveDepositRequest(
  adminEmail: string,
  req: DepositRequest,
): Promise<void> {
  const path = `depositRequests/${req.id}`;
  const reqRef = doc(db, 'depositRequests', req.id);
  const userRef = doc(db, 'users', req.userId);
  const userLedgerRef = doc(db, 'users', req.userId, 'ledger', makeDocId('wdep'));
  const merchantLedgerRef = doc(db, 'merchantLedger', makeDocId('in_wallet'));

  try {
    await runTransaction(db, async (tx) => {
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists()) throw new Error('Deposit request not found.');
      if (reqSnap.data().status !== 'PENDING') {
        throw new Error('This deposit request has already been processed.');
      }

      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('Customer account not found.');
      const userData = userSnap.data() as UserAccount;

      const nextPlan = req.targetPlan !== 'NONE' ? req.targetPlan : userData.plan;
      const nextCanExportPdf =
        userData.canExportPdf ||
        nextPlan === 'PRO' ||
        nextPlan === 'BUSINESS' ||
        req.grantsWhiteLabel;
      const nextCanInviteTeam =
        userData.canInviteTeam || nextPlan === 'BUSINESS';
      const nextHasWhiteLabel =
        userData.hasWhiteLabel || req.grantsWhiteLabel;

      tx.update(reqRef, {
        status: 'APPROVED',
        reviewedBy: adminEmail.slice(0, 254),
        updatedAt: serverTimestamp(),
      });

      tx.update(userRef, {
        plan: nextPlan,
        creditBalance: userData.creditBalance + req.creditsRequested,
        canExportPdf: nextCanExportPdf,
        canInviteTeam: nextCanInviteTeam,
        hasWhiteLabel: nextHasWhiteLabel,
        updatedAt: serverTimestamp(),
      });

      tx.set(userLedgerRef, {
        userId: req.userId,
        type: 'WALLET_DEPOSIT_APPROVED',
        creditsDelta: req.creditsRequested,
        amountCents: req.amountCents,
        description: `Approved Wallet Deposit — ${req.itemLabel}`.slice(0, 240),
        auditType: 'NONE',
        referenceId: req.paymentReference.slice(0, 160),
        createdAt: serverTimestamp(),
      });

      tx.set(merchantLedgerRef, {
        direction: 'INCOMING',
        source: 'DIRECT_WALLET',
        amountCents: req.amountCents,
        currency: 'USD',
        sku: req.sku,
        description: `${req.itemLabel} (${req.userEmail})`.slice(0, 240),
        payerUid: req.userId,
        payerEmail: req.userEmail,
        referenceId: req.paymentReference.slice(0, 160),
        destination: 'Owner Receiving Wallet',
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function rejectDepositRequest(
  adminEmail: string,
  reqId: string,
): Promise<void> {
  const path = `depositRequests/${reqId}`;
  try {
    await runTransaction(db, async (tx) => {
      const reqRef = doc(db, 'depositRequests', reqId);
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists()) throw new Error('Deposit request not found.');
      if (reqSnap.data().status !== 'PENDING') {
        throw new Error('This deposit request has already been processed.');
      }
      tx.update(reqRef, {
        status: 'REJECTED',
        reviewedBy: adminEmail.slice(0, 254),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadMerchantLedger(): Promise<MerchantLedgerEntry[]> {
  const path = 'merchantLedger';
  try {
    const q = query(
      collection(db, 'merchantLedger'),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        direction: data.direction === 'PAYOUT' ? 'PAYOUT' : 'INCOMING',
        source: data.source,
        amountCents: Number(data.amountCents || 0),
        currency: 'USD',
        sku: String(data.sku || ''),
        description: String(data.description || ''),
        payerUid: String(data.payerUid || ''),
        payerEmail: String(data.payerEmail || ''),
        referenceId: String(data.referenceId || ''),
        destination: String(data.destination || ''),
        createdAtIso: toIsoString(data.createdAt),
      } as MerchantLedgerEntry;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordMerchantPayout(
  adminUid: string,
  adminEmail: string,
  amountCents: number,
  source: 'BANK_PAYOUT' | 'CRYPTO_WITHDRAWAL',
  destination: string,
  referenceId: string,
  note: string,
): Promise<void> {
  const entryId = makeDocId('payout');
  const path = `merchantLedger/${entryId}`;
  try {
    await setDoc(doc(db, 'merchantLedger', entryId), {
      direction: 'PAYOUT',
      source,
      amountCents: Math.round(amountCents),
      currency: 'USD',
      sku: 'OWNER_PAYOUT',
      description: (note.trim() || `Owner payout to ${destination}`).slice(0, 240),
      payerUid: adminUid,
      payerEmail: adminEmail,
      referenceId: (referenceId.trim() || entryId).slice(0, 160),
      destination: destination.trim().slice(0, 160),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
