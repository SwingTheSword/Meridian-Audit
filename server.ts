import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import Stripe from 'stripe';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

type AuditType = 'BASIC' | 'DEEP';
type CatalogSku =
  | 'PRO_MONTHLY'
  | 'BUSINESS_MONTHLY'
  | 'PACK_3'
  | 'PACK_5'
  | 'PACK_20'
  | 'ENTERPRISE_WHITE_LABEL';

interface ServerCatalogItem {
  sku: CatalogSku;
  name: string;
  mode: 'subscription' | 'payment';
  priceCents: number;
  creditsIncluded: number;
  targetPlan: 'NONE' | 'PRO' | 'BUSINESS';
  grantsWhiteLabel: boolean;
  envPriceKey: string;
  recurringInterval?: 'month' | 'year';
}

const SERVER_CATALOG: Record<CatalogSku, ServerCatalogItem> = {
  PRO_MONTHLY: {
    sku: 'PRO_MONTHLY',
    name: 'Meridian Audit Pro Monthly (5 Audits/mo)',
    mode: 'subscription',
    priceCents: 4900,
    creditsIncluded: 5,
    targetPlan: 'PRO',
    grantsWhiteLabel: false,
    envPriceKey: 'STRIPE_PRICE_PRO_MONTHLY',
    recurringInterval: 'month',
  },
  BUSINESS_MONTHLY: {
    sku: 'BUSINESS_MONTHLY',
    name: 'Meridian Audit Business Monthly (Unlimited Audits)',
    mode: 'subscription',
    priceCents: 10000,
    creditsIncluded: 0,
    targetPlan: 'BUSINESS',
    grantsWhiteLabel: false,
    envPriceKey: 'STRIPE_PRICE_BUSINESS_MONTHLY',
    recurringInterval: 'month',
  },
  PACK_3: {
    sku: 'PACK_3',
    name: 'Meridian Audit — 3 Extra Audit Credits',
    mode: 'payment',
    priceCents: 2000,
    creditsIncluded: 3,
    targetPlan: 'NONE',
    grantsWhiteLabel: false,
    envPriceKey: 'STRIPE_PRICE_PACK_3',
  },
  PACK_5: {
    sku: 'PACK_5',
    name: 'Meridian Audit — 5 Extra Audit Credits',
    mode: 'payment',
    priceCents: 3200,
    creditsIncluded: 5,
    targetPlan: 'NONE',
    grantsWhiteLabel: false,
    envPriceKey: 'STRIPE_PRICE_PACK_5',
  },
  PACK_20: {
    sku: 'PACK_20',
    name: 'Meridian Audit — 20 Extra Audit Credits',
    mode: 'payment',
    priceCents: 11000,
    creditsIncluded: 20,
    targetPlan: 'NONE',
    grantsWhiteLabel: false,
    envPriceKey: 'STRIPE_PRICE_PACK_20',
  },
  ENTERPRISE_WHITE_LABEL: {
    sku: 'ENTERPRISE_WHITE_LABEL',
    name: 'Meridian Audit — Custom Branding & White-Label (Annual)',
    mode: 'payment',
    priceCents: 50000,
    creditsIncluded: 0,
    targetPlan: 'NONE',
    grantsWhiteLabel: true,
    envPriceKey: 'STRIPE_PRICE_WHITE_LABEL',
  },
};

function getStripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key || key === 'MY_STRIPE_SECRET_KEY') return null;
  return new Stripe(key);
}

function resolveAppOrigin(req: express.Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl.startsWith('http') && envUrl !== 'MY_APP_URL') {
    return envUrl.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

interface IncomingDocument {
  id: string;
  name: string;
  category: 'pitch_deck' | 'financials' | 'legal' | 'other';
  mimeType: string;
  contentText?: string;
  base64Data?: string;
}

interface AuditRequestBody {
  dealName?: string;
  auditFocus?: string;
  auditType?: AuditType;
  documents?: IncomingDocument[];
}

const AUDIT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    dealName: {
      type: 'string',
      description: 'Formal name of the target company or transaction derived from the documents.',
    },
    executiveVerdict: {
      type: 'string',
      enum: [
        'Proceed with Price Adjustment & Indemnities',
        'Pause Pending Cure of Blockers',
        'Standard Conditions Apply',
        'High Risk — Recommend Walk-Away Review',
      ],
      description: 'Senior M&A Auditor headline transaction recommendation.',
    },
    executiveSummary: {
      type: 'string',
      description:
        'Concise 3-5 sentence institutional executive diligence summary detailing key financial misstatements, legal exposures, missing signatures, and deal-structuring implications.',
    },
    valuationImpactSummary: {
      type: 'string',
      description:
        'Clear analysis of how actual financials, debt-like items, restricted cash, and legal liabilities affect Enterprise Value, Quality of Earnings (QoE), and Working Capital peg.',
    },
    totalQuantifiedExposure: {
      type: 'string',
      description:
        'Summary string of aggregate quantified dollar exposures and revenue/cash gaps identified.',
    },
    redFlags: {
      type: 'array',
      description:
        'Exhaustive table of every legal liability, missing signature, inconsistent revenue reporting issue, IP gap, governance failure, tax issue, or customer concentration risk found across all attached documents.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Sequential identifier such as RF-01, RF-02.' },
          title: { type: 'string', description: 'Concise, specific title of the red flag.' },
          category: {
            type: 'string',
            enum: [
              'Legal Liability',
              'Missing Signature',
              'Inconsistent Revenue Reporting',
              'IP & Ownership',
              'Governance & Tax',
              'Customer Concentration',
            ],
          },
          severity: {
            type: 'string',
            enum: ['Critical', 'High', 'Medium', 'Low'],
          },
          sourceDocument: {
            type: 'string',
            description: 'Exact file name(s) where the red flag appears.',
          },
          locationCitation: {
            type: 'string',
            description: 'Exact section, slide, page, clause, or schedule reference.',
          },
          evidenceExcerpt: {
            type: 'string',
            description: 'Direct verbatim quote or exact numbers extracted from the source document.',
          },
          financialImpact: {
            type: 'string',
            description: 'Quantified dollar exposure, revenue at risk, or clear description of financial impact.',
          },
          analysis: {
            type: 'string',
            description: 'Senior M&A Auditor analysis explaining legal, accounting, or closing risk.',
          },
          recommendedAction: {
            type: 'string',
            description: 'Specific M&A structuring remedy (e.g., closing condition, escrow holdback, special indemnity, purchase price reduction).',
          },
        },
        required: [
          'id',
          'title',
          'category',
          'severity',
          'sourceDocument',
          'locationCitation',
          'evidenceExcerpt',
          'financialImpact',
          'analysis',
          'recommendedAction',
        ],
      },
    },
    deckVsFinancials: {
      type: 'array',
      description:
        'Line-by-line comparison reconciling every material claim in the Pitch Deck against actual figures and disclosures in the Financial Statements and legal records.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Sequential identifier such as CMP-01, CMP-02.' },
          metric: {
            type: 'string',
            description: 'Financial, operational, or legal claim metric being compared.',
          },
          pitchDeckClaim: {
            type: 'string',
            description: 'Exact claim or figure stated in the Pitch Deck.',
          },
          pitchDeckSource: {
            type: 'string',
            description: 'Exact slide or section citation from the Pitch Deck.',
          },
          financialActual: {
            type: 'string',
            description: 'Actual verified figure or fact from the Financials or Legal records.',
          },
          financialSource: {
            type: 'string',
            description: 'Exact schedule, line item, or contract citation.',
          },
          variance: {
            type: 'string',
            description: 'Exact numerical dollar/percentage variance or concise factual discrepancy.',
          },
          status: {
            type: 'string',
            enum: [
              'Material Misstatement',
              'Aggressive Presentation',
              'Timing Difference',
              'Unverified Claim',
              'Verified Match',
            ],
          },
          auditorCommentary: {
            type: 'string',
            description: 'Forensic explanation of the root cause of the discrepancy.',
          },
        },
        required: [
          'id',
          'metric',
          'pitchDeckClaim',
          'pitchDeckSource',
          'financialActual',
          'financialSource',
          'variance',
          'status',
          'auditorCommentary',
        ],
      },
    },
    informationRequestList: {
      type: 'array',
      description: 'Actionable follow-up due diligence Information Request List (IRL) items required before signing or closing.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Sequential identifier such as IRL-01, IRL-02.' },
          item: { type: 'string', description: 'Specific document, cure, or verification requested.' },
          priority: {
            type: 'string',
            enum: ['Closing Blocker', 'Pre-Signing', 'Post-Closing'],
          },
          owner: { type: 'string', description: 'Responsible counterparty role.' },
          rationale: { type: 'string', description: 'Why this item is necessary to mitigate an identified red flag.' },
        },
        required: ['id', 'item', 'priority', 'owner', 'rationale'],
      },
    },
  },
  required: [
    'dealName',
    'executiveVerdict',
    'executiveSummary',
    'valuationImpactSummary',
    'totalQuantifiedExposure',
    'redFlags',
    'deckVsFinancials',
    'informationRequestList',
  ],
};

const SENIOR_AUDITOR_SYSTEM_INSTRUCTION = `You are a Senior M&A Auditor and Transaction Advisory Partner with 20+ years of experience leading buy-side financial, legal, and commercial due diligence.

Your mandate:
1. Forensically inspect EVERY attached document (Pitch Decks, Financial Statements, Ledgers, Contracts, Board Consents, Tax Notices, Cap Tables, PDFs, and scanned images).
2. Produce a thorough, evidence-backed Table of Red Flags explicitly hunting for:
   - Legal liabilities (pending or threatened litigation, patent/IP infringement demands, change-of-control termination triggers, debt-like 2x liquidation preferences, breach of charter protective provisions)
   - Missing signatures & execution defects (blank signature blocks, undated agreements, unexecuted IP assignments, missing Board or Preferred Director consents)
   - Inconsistent revenue reporting & Quality of Earnings issues (ASC 606 premature TCV recognition, non-binding LOIs counted as ARR, one-time fees/pass-through hardware blended into SaaS ARR, COGS misclassified into OpEx, improper EBITDA add-backs, restricted cash counted as unrestricted cash, hidden churn)
   - IP & Ownership gaps, Governance & Tax exposures (409A discounted options, delinquent franchise taxes / void good standing), and Customer Concentration risks.
3. Produce a rigorous Pitch Deck vs. Actual Financials Reconciliation Table comparing EVERY quantitative and qualitative claim in the Pitch Deck against the actual data in the Financials and supporting legal records. Calculate exact dollar and percentage variances.
4. Generate a focused Information Request List (IRL) of concrete items needed prior to signing or closing.

Strict Auditor Standards:
- Never fabricate facts, numbers, or citations that are not present in the attached documents.
- Cite exact filenames, slide numbers, contract sections, and line items.
- Quantify dollar exposure wherever numbers exist in the source files.
- Order Red Flags by severity (Critical first, then High, Medium, Low).
- Keep prose crisp, authoritative, institutional, and completely free of filler.`;

const CATEGORY_LABELS: Record<IncomingDocument['category'], string> = {
  pitch_deck: 'Pitch Deck / Management Presentation',
  financials: 'Financial Statements / Ledger Data',
  legal: 'Legal Contracts / Governance / Tax',
  other: 'Commercial / Supporting Document',
};

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('429') || msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('ETIMEDOUT');
}

function formatApiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg === 'GEMINI_API_KEY_MISSING') {
    return {
      status: 500,
      message: 'Gemini API key is not configured. Please check your key in Settings > Secrets.',
    };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API access was denied or the API key is invalid. Please verify your API key in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please wait a moment and retry, or check your quota in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: `Audit analysis failed: ${msg.slice(0, 280)}`,
  };
}

function buildMultimodalInput(
  dealName: string,
  auditFocus: string,
  auditType: AuditType,
  documents: IncomingDocument[],
): Array<Record<string, unknown>> {
  const blocks: Array<Record<string, unknown>> = [];

  const manifestLines = documents.map(
    (doc, index) => `${index + 1}. ${doc.name} [Category: ${CATEGORY_LABELS[doc.category] || 'Other'} | Type: ${doc.mimeType}]`,
  );

  const depthInstruction =
    auditType === 'DEEP'
      ? 'AUDIT DEPTH: DEEP DILIGENCE AUDIT (2 Credits). Perform exhaustive clause-by-clause legal, tax, IP, working capital, and ASC 606 forensic cross-examination across every line item and schedule.'
      : 'AUDIT DEPTH: STANDARD AUDIT (1 Credit). Identify all material red flags, missing signatures, legal exposures, and core Pitch Deck vs. Financials variances concisely.';

  blocks.push({
    type: 'text',
    text: [
      `TRANSACTION / DEAL NAME: ${dealName || 'Untitled M&A Transaction'}`,
      depthInstruction,
      `ATTACHED DATA ROOM MANIFEST (${documents.length} documents):`,
      ...manifestLines,
      auditFocus.trim()
        ? `\nSPECIFIC AUDITOR FOCUS INSTRUCTIONS:\n${auditFocus.trim()}`
        : '',
      '\nAnalyze every attached document below and return the complete structured JSON M&A audit report.',
    ]
      .filter(Boolean)
      .join('\n'),
  });

  for (const doc of documents) {
    const header = `\n--- BEGIN DOCUMENT: ${doc.name} (${CATEGORY_LABELS[doc.category] || 'Other'}) ---`;
    const footer = `--- END DOCUMENT: ${doc.name} ---\n`;

    if (doc.base64Data && doc.mimeType === 'application/pdf') {
      blocks.push({ type: 'text', text: header });
      blocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: doc.base64Data,
      });
      blocks.push({ type: 'text', text: footer });
    } else if (
      doc.base64Data &&
      (doc.mimeType === 'image/png' ||
        doc.mimeType === 'image/jpeg' ||
        doc.mimeType === 'image/webp')
    ) {
      blocks.push({ type: 'text', text: header });
      blocks.push({
        type: 'image',
        mime_type: doc.mimeType,
        data: doc.base64Data,
      });
      blocks.push({ type: 'text', text: footer });
    } else if (doc.contentText && doc.contentText.trim().length > 0) {
      const trimmedText =
        doc.contentText.length > 250000
          ? `${doc.contentText.slice(0, 250000)}\n[...truncated at 250,000 characters...]`
          : doc.contentText;
      blocks.push({
        type: 'text',
        text: `${header}\n${trimmedText}\n${footer}`,
      });
    }
  }

  return blocks;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Stripe Webhook MUST receive raw Buffer body prior to express.json()
  app.post(
    '/api/billing/webhook',
    express.raw({ type: 'application/json' }),
    (req, res) => {
      const stripe = getStripeClient();
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
      const signature = req.headers['stripe-signature'];

      if (!stripe || !webhookSecret) {
        res.status(503).json({
          error: 'Stripe webhook is not configured. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in Settings > Secrets.',
        });
        return;
      }

      if (typeof signature !== 'string') {
        res.status(400).json({ error: 'Missing Stripe-Signature header.' });
        return;
      }

      try {
        const event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
        if (event.type === 'checkout.session.completed') {
          const session = event.data.object as Stripe.Checkout.Session;
          console.log(
            `[Stripe Webhook] checkout.session.completed: session=${session.id} userId=${session.metadata?.userId ?? 'unknown'} sku=${session.metadata?.sku ?? 'unknown'}`,
          );
        } else if (event.type === 'invoice.payment_succeeded') {
          const invoice = event.data.object as Stripe.Invoice;
          console.log(
            `[Stripe Webhook] invoice.payment_succeeded: invoice=${invoice.id} customer=${String(invoice.customer)}`,
          );
        }
        res.json({ received: true, eventType: event.type });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Invalid Stripe signature';
        res.status(400).json({ error: `Webhook verification failed: ${msg}` });
      }
    },
  );

  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Billing configuration status (never exposes secrets)
  app.get('/api/billing/status', (req, res) => {
    const stripe = getStripeClient();
    const webhookConfigured = Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim());
    const origin = resolveAppOrigin(req);
    res.json({
      stripeConfigured: Boolean(stripe),
      webhookConfigured,
      webhookUrl: `${origin}/api/billing/webhook`,
    });
  });

  // Create a Stripe Checkout Session for subscriptions, credit packs, or white-label add-on
  app.post('/api/billing/checkout', async (req, res) => {
    try {
      const stripe = getStripeClient();
      if (!stripe) {
        res.status(503).json({
          error:
            'Stripe card checkout is not active yet. Add STRIPE_SECRET_KEY in Settings > Secrets, or pay via Direct Receiving Wallet transfer below.',
        });
        return;
      }

      const { sku, userId, userEmail, stripeCustomerId } = (req.body || {}) as {
        sku?: string;
        userId?: string;
        userEmail?: string;
        stripeCustomerId?: string;
      };

      if (!sku || !(sku in SERVER_CATALOG)) {
        res.status(400).json({ error: 'Invalid pricing SKU requested.' });
        return;
      }
      if (!userId || typeof userId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
        res.status(401).json({ error: 'Sign in required before starting checkout.' });
        return;
      }
      if (!userEmail || typeof userEmail !== 'string' || !userEmail.includes('@')) {
        res.status(400).json({ error: 'Valid account email is required.' });
        return;
      }

      const item = SERVER_CATALOG[sku as CatalogSku];
      const configuredPriceId = process.env[item.envPriceKey]?.trim();
      const origin = resolveAppOrigin(req);

      const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = configuredPriceId
        ? [{ price: configuredPriceId, quantity: 1 }]
        : [
            {
              price_data: {
                currency: 'usd',
                unit_amount: item.priceCents,
                product_data: {
                  name: item.name,
                },
                ...(item.mode === 'subscription'
                  ? { recurring: { interval: item.recurringInterval || 'month' } }
                  : {}),
              },
              quantity: 1,
            },
          ];

      const sessionParams: Stripe.Checkout.SessionCreateParams = {
        mode: item.mode,
        line_items: lineItems,
        metadata: {
          userId,
          userEmail,
          sku: item.sku,
          type: item.mode === 'subscription' ? 'PLAN_UPGRADE' : 'CREDIT_PURCHASE',
        },
        success_url: `${origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/?checkout=cancelled`,
      };

      if (stripeCustomerId && typeof stripeCustomerId === 'string' && stripeCustomerId.startsWith('cus_')) {
        sessionParams.customer = stripeCustomerId;
      } else {
        sessionParams.customer_email = userEmail;
      }

      const session = await stripe.checkout.sessions.create(sessionParams);
      if (!session.url) {
        res.status(502).json({ error: 'Stripe did not return a checkout URL.' });
        return;
      }

      res.json({ url: session.url, sessionId: session.id });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create Stripe Checkout session.';
      res.status(500).json({ error: msg.slice(0, 260) });
    }
  });

  // Verify a completed Stripe Checkout session server-side before crediting Firestore
  app.post('/api/billing/verify-session', async (req, res) => {
    try {
      const stripe = getStripeClient();
      if (!stripe) {
        res.status(503).json({ error: 'Stripe is not configured on the server.' });
        return;
      }

      const { sessionId, userId } = (req.body || {}) as {
        sessionId?: string;
        userId?: string;
      };

      if (
        !sessionId ||
        typeof sessionId !== 'string' ||
        !/^cs_(test|live)_[a-zA-Z0-9_]{16,150}$/.test(sessionId)
      ) {
        res.status(400).json({ error: 'Invalid Stripe Checkout session ID.' });
        return;
      }
      if (!userId || typeof userId !== 'string') {
        res.status(401).json({ error: 'Authentication required to verify purchase.' });
        return;
      }

      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.payment_status !== 'paid') {
        res.status(402).json({ error: 'Stripe checkout session has not been paid.' });
        return;
      }

      if (session.metadata?.userId !== userId) {
        res.status(403).json({ error: 'Checkout session does not belong to the signed-in user.' });
        return;
      }

      const sku = session.metadata?.sku as CatalogSku | undefined;
      if (!sku || !(sku in SERVER_CATALOG)) {
        res.status(400).json({ error: 'Unrecognized SKU in Stripe session metadata.' });
        return;
      }

      const item = SERVER_CATALOG[sku];
      res.json({
        verified: {
          sessionId: session.id,
          sku: item.sku,
          itemLabel: item.name,
          amountCents: session.amount_total ?? item.priceCents,
          creditsGranted: item.creditsIncluded,
          targetPlan: item.targetPlan,
          grantsWhiteLabel: item.grantsWhiteLabel,
          stripeCustomerId: typeof session.customer === 'string' ? session.customer : '',
          subscriptionId: typeof session.subscription === 'string' ? session.subscription : '',
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to verify Stripe Checkout session.';
      res.status(500).json({ error: msg.slice(0, 260) });
    }
  });

  app.post('/api/audit', async (req, res) => {
    try {
      const body = (req.body || {}) as AuditRequestBody;
      const documents = Array.isArray(body.documents) ? body.documents : [];
      const dealName = typeof body.dealName === 'string' ? body.dealName.trim() : '';
      const auditFocus = typeof body.auditFocus === 'string' ? body.auditFocus : '';
      const auditType: AuditType = body.auditType === 'DEEP' ? 'DEEP' : 'BASIC';

      if (documents.length === 0) {
        res.status(400).json({ error: 'Attach at least one deal room document before running the audit.' });
        return;
      }

      if (documents.length > 25) {
        res.status(400).json({ error: 'Maximum of 25 documents per audit run.' });
        return;
      }

      const validDocs = documents.filter(
        (d) =>
          d &&
          typeof d.name === 'string' &&
          ((typeof d.contentText === 'string' && d.contentText.trim().length > 0) ||
            (typeof d.base64Data === 'string' && d.base64Data.length > 0)),
      );

      if (validDocs.length === 0) {
        res.status(400).json({ error: 'No readable document content was found in the attached files.' });
        return;
      }

      const ai = getGeminiClient();
      const multimodalInput = buildMultimodalInput(dealName, auditFocus, auditType, validDocs);

      let interaction: { output_text?: string } | undefined;
      let lastError: unknown;

      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          interaction = await ai.interactions.create({
            model: 'gemini-helium',
            input: multimodalInput as never,
            system_instruction: SENIOR_AUDITOR_SYSTEM_INSTRUCTION,
            generation_config: {
              thinking_level: auditType === 'DEEP' ? 'high' : 'low',
            },
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: AUDIT_RESPONSE_SCHEMA,
            },
          });
          break;
        } catch (err) {
          lastError = err;
          if (attempt < 2 && isRetryableError(err)) {
            await sleep(1200 * (attempt + 1));
            continue;
          }
          throw err;
        }
      }

      if (!interaction) {
        throw lastError || new Error('Empty response from Gemini API');
      }

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        res.status(502).json({ error: 'The audit model returned an empty response. Please retry.' });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawOutput) as Record<string, unknown>;
      } catch {
        const cleaned = rawOutput.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        parsed = JSON.parse(cleaned) as Record<string, unknown>;
      }

      const report = {
        ...parsed,
        dealName: (typeof parsed.dealName === 'string' && parsed.dealName.trim()) || dealName || 'M&A Due Diligence Review',
        auditedAt: new Date().toISOString(),
        documentsAnalyzed: validDocs.map((d) => d.name),
      };

      res.json({ report, auditType });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const httpServer = http.createServer(app);

  if (IS_PROD) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian Audit server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Meridian Audit server:', err);
  process.exit(1);
});
