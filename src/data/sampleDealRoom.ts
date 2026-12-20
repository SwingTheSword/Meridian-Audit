import type { DealDocument } from '../types/audit';

const PITCH_DECK_TEXT = `HELIOS CLOUD LOGISTICS INC. — STRATEGIC ACQUISITION & SERIES B MANAGEMENT PRESENTATION
CONFIDENTIAL — Q1 2026 | TARGET VALUATION: $145M (7.9x FY2025 ARR)

========================================================================
SLIDE 1: EXECUTIVE OVERVIEW
========================================================================
Helios Cloud Logistics Inc. ("Helios") is a pure-play B2B SaaS freight telemetry and autonomous route optimization platform serving Fortune 1000 supply chain operators across North America.
- Founded: 2021 (Delaware C-Corp)
- Headquarters: Chicago, IL
- Full-Time Headcount: 68 employees

========================================================================
SLIDE 3: EXPLOSIVE TOP-LINE GROWTH & RECURRING SCALE
========================================================================
- FY2025 Annual Recurring Revenue (ARR): $18.4M (+112% YoY vs. $8.7M in FY2024)
- FY2025 Total GAAP Revenue: $16.8M (+98% YoY)
- Q4 2025 Exit Run-Rate Revenue: $18.4M annualized
- 96% of total revenue is pure software subscription revenue with high multi-year visibility.
- Signed 18 new enterprise logos in FY2025 with average contract value (ACV) of $415,000.

========================================================================
SLIDE 5: BEST-IN-CLASS SAAS UNIT ECONOMICS & PROFITABILITY
========================================================================
- Gross Margin: 78.5% ("Pure SaaS Margin Profile")
- Net Revenue Retention (NRR): 128% across enterprise cohorts
- Annual Logo Churn: Less than 2.5% (industry-leading stickiness)
- Profitability Inflection: Achieved positive Adjusted EBITDA of +$1.2M in Q4 2025; full-year FY2025 Adjusted EBITDA near breakeven at -$0.4M.
- Cash Balance (Dec 31, 2025): $6.4M with zero long-term debt encumbrances.

========================================================================
SLIDE 7: DIVERSIFIED ENTERPRISE CUSTOMER BASE
========================================================================
- 44 active enterprise customers across retail, cold-chain, and industrial manufacturing.
- Well-diversified revenue base: No single customer represents more than 12% of total revenue.
- Top 5 customers collectively represent under 34% of total revenue.
- All enterprise agreements are locked in under standard 3-year non-cancelable Master Services Agreements (MSAs) with automatic annual 6% price escalators.

========================================================================
SLIDE 9: PROPRIETARY TECHNOLOGY, IP MOAT & CLEAN LEGAL STANDING
========================================================================
- 100% proprietary v3 QuantumRoute optimization engine developed entirely in-house.
- Full IP assignment agreements executed by all founders, officers, and engineering staff.
- Zero pending or threatened litigation, regulatory inquiries, or third-party intellectual property claims.
- Clean corporate structure in good standing in Delaware with standard 1x non-participating preferred stock waterfall.
`;

const FINANCIALS_CSV = `HELIOS CLOUD LOGISTICS INC. — FY2025 AUDITED FINANCIAL STATEMENTS & REVENUE SCHEDULE (USD THOUSANDS)
Prepared by: Grant & Calder LLP (Draft Audit Workbook — Period Ended Dec 31, 2025)

SECTION A: CONSOLIDATED INCOME STATEMENT (GAAP)
Line Item,FY2024 Actual ($K),Q1 2025 ($K),Q2 2025 ($K),Q3 2025 ($K),Q4 2025 ($K),FY2025 Audited Total ($K),Audit Footnote
SaaS Subscription Revenue (Recognized ASC 606),7120,2310,2540,2680,2770,10300,Recognized ratably over active contract service periods
One-Time Implementation & Onboarding Fees,680,310,340,380,370,1400,Non-recurring professional services; recognized upon milestone delivery
Pass-Through Hardware & Freight Brokerage Reselling,410,290,340,390,430,1450,Low-margin GPS transponder resale and third-party freight pass-through (14% gross margin)
TOTAL GAAP REVENUE,8210,2910,3220,3450,3570,13150,Note 2: Management internal flash report had erroneously recognized $3650K of multi-year signed TCV upfront prior to ASC 606 audit adjustment
Cost of Revenue — Cloud Infrastructure & Telemetry APIs,1120,490,540,610,680,2320,Includes $840K third-party mapping/telemetry fees previously miscoded to R&D in management deck
Cost of Revenue — Customer Support & Manual Ops Labor,590,320,360,410,420,1510,Manual dispatch override team required to service enterprise SLAs; previously excluded from deck COGS
Cost of Revenue — Pass-Through Hardware & Freight Costs,355,250,290,335,375,1250,Direct cost of resold transponders and brokerage pass-through
TOTAL COST OF REVENUE (COGS),2065,1060,1190,1355,1475,5080,
GROSS PROFIT,6145,1850,2030,2095,2095,8070,
BLENDED GROSS MARGIN (%),74.8%,63.6%,63.0%,60.7%,58.7%,61.4%,Declining trend from 74.8% in FY24 to 58.7% in Q4 2025
Research & Development (R&D),2890,940,980,1010,1020,3950,
Sales & Marketing (S&M),3150,1020,1080,1110,1140,4350,
General & Administrative (G&A),1480,520,540,560,630,2250,Includes $210K outside IP litigation defense counsel accrual in Q4 2025
OPERATING INCOME (EBIT),-1375,-630,-570,-585,-695,-2480,
Depreciation & Amortization,210,60,65,70,75,270,
Stock-Based Compensation,190,55,60,65,210,390,
GAAP EBITDA,-1165,-570,-505,-515,-620,-2210,Q4 2025 GAAP EBITDA is -$620K (Management deck Adjusted EBITDA of +$1.2M improperly added back $1.61M of recurring core engineering payroll labeled "platform migration")
Net Income,-1490,-680,-630,-655,-815,-2780,Includes $300K accrued interest on Subordinated Convertible Bridge Note

SECTION B: ARR & COHORT RETENTION RECONCILIATION (AS OF DEC 31, 2025)
Metric,Management Pitch Deck Claim,Audited Financial Schedule,Variance,Audit Finding
Ending Recurring ARR (Annualized Active SaaS Subscriptions),$18400K,$12900K,-$5500K,Deck ARR improperly includes $3100K of non-binding signed Letters of Intent (LOIs) with $0 billed and $2400K of one-time implementation + hardware revenue
FY2025 Net Revenue Retention (NRR),128.0%,101.2%,-26.8 pts,Deck excluded 5 churned mid-market accounts totaling $1180K ARR by classifying them as "non-core pilot sunset"
FY2025 Annual Logo Churn,2.4%,11.4%,+9.0 pts,5 of 44 beginning enterprise logos churned in FY2025 (11.4% actual logo churn)
Cash & Cash Equivalents (Dec 31 2025),$6400K,$3920K,-$2480K,Deck cash balance includes $2480K in restricted customer freight escrow deposits that cannot be used for working capital
Total Debt & Debt-Like Obligations,$0K,$2840K,+$2840K,Excludes $2500K Subordinated Convertible Bridge Note (with 2.0x CoC payoff = $5000K) plus $340K accrued interest

SECTION C: TOP CUSTOMER REVENUE CONCENTRATION (FY2025 GAAP REVENUE = $13150K)
Customer Name,FY2025 Recognized Revenue ($K),% of Total GAAP Revenue,Contract Expiration,Status / Notes
Apex Global Freight Inc.,3180,24.2%,2026-06-30,Single largest customer (24.2% vs 12% cap claimed in deck); contract renewal open and unsigned MSA on file
NorthCoast Cold Storage LLC,1540,11.7%,2026-09-15,Requested 22% price reduction during Q4 2025 QBR due to routing latency issues
Meridian Retail Distribution,1120,8.5%,2027-03-31,Active; includes $480K low-margin hardware pass-through
Vanguard Parcel Systems,980,7.5%,2026-05-01,Notice of non-renewal discussion logged in CRM Nov 2025
Summit Industrial Supply,890,6.8%,2027-11-30,Active
All Other 39 Customers Combined,5440,41.4%,Various,Top 5 customers equal 58.6% of total GAAP revenue (vs 34% claimed in Pitch Deck)
`;

const LEGAL_CONTRACTS_TEXT = `HELIOS CLOUD LOGISTICS INC. — MATERIAL CONTRACTS & LEGAL DISCLOSURES EXTRACT
DATA ROOM FOLDER: 04_LEGAL_AND_CONTRACTS

========================================================================
DOCUMENT 4.1: MASTER SERVICES AGREEMENT — APEX GLOBAL FREIGHT INC.
========================================================================
Parties: Helios Cloud Logistics Inc. ("Provider") and Apex Global Freight Inc. ("Customer")
Representing: $3.18M FY2025 Revenue (24.2% of Company Revenue)
Effective Date: [TBD — LEFT BLANK IN EXECUTED PDF]

Section 4.2 (Term & Termination for Convenience):
Notwithstanding the 36-month Initial Term stated on Order Form #1, Customer may terminate this Agreement or any Order Form for convenience, without penalty or early termination fee, upon thirty (30) days' prior written notice to Provider.

Section 14.3 (Change of Control):
In the event Provider undergoes a Change of Control (defined as any merger, consolidation, sale of substantially all assets, or transfer of more than 50% of voting equity), Customer shall have the unilateral right to terminate this Agreement immediately upon written notice and receive a pro-rata refund of all prepaid unused fees. Assignment of this Agreement requires Customer's prior written consent.

SIGNATURE BLOCK (Page 18 of 18):
FOR HELIOS CLOUD LOGISTICS INC.:
Signed: /s/ David K. Holloway
Name: David K. Holloway, Chief Executive Officer
Date: March 14, 2024

FOR APEX GLOBAL FREIGHT INC.:
Signed: _______________________________  [BLANK — MISSING SIGNATURE]
Name: Rebecca Lin, EVP Supply Chain Operations
Date: _______________________________    [BLANK — UNDATED]
[Auditor Note: Company has been billing Apex under monthly purchase orders referencing this unsigned draft MSA.]

========================================================================
DOCUMENT 4.2: PROPRIETARY INFORMATION & INVENTION ASSIGNMENT AGREEMENT (PIIA)
========================================================================
Employee / Co-Founder: Dr. Marcus Vance (Co-Founder & Chief Technology Officer; separated from company August 29, 2025)
Role: Principal Architect of the v3 QuantumRoute Core Optimization Engine (2023–2025)

Clause 2.1 (Assignment of Inventions): Standard assignment language for work performed during employment.
Exhibit A (List of Prior Inventions & Confirmatory Assignment of v3 QuantumRoute Patent Application No. 18/409,221):
- Status of Exhibit A: NOT EXECUTED / MISSING SIGNATURE.
- Separation & Release Agreement (dated Aug 29, 2025): Unsigned by Dr. Vance. Email correspondence in folder 04.2b dated Sept 12, 2025 shows Dr. Vance's legal counsel asserting co-ownership rights over the v3 routing heuristic developed partially using Dr. Vance's pre-incorporation university lab codebase and demanding $1.2M cash buyout or 4% royalty prior to executing confirmatory IP assignment.

========================================================================
DOCUMENT 4.3: NOTICE OF PATENT INFRINGEMENT & DEMAND LETTER
========================================================================
Date: November 14, 2025
From: Cravath, Mercer & Holt LLP (Outside Counsel for RouteLogic Corp.)
To: David K. Holloway, CEO, Helios Cloud Logistics Inc.
Subject: Formal Notice of Infringement — U.S. Patent No. 11,482,910 ("Dynamic Multi-Modal Freight Telemetry Routing")

Summary of Notice:
RouteLogic Corp. formally notifies Helios Cloud Logistics Inc. that Helios's QuantumRoute v3 module directly infringes Claims 1, 7, and 14 of U.S. Patent No. 11,482,910. RouteLogic Corp. demands that Helios cease and desist all commercial distribution within sixty (60) days or enter into a retroactive licensing settlement of $4,500,000 plus a 5% ongoing gross revenue royalty. If unresolved by January 15, 2026, RouteLogic intends to file suit in the U.S. District Court for the Eastern District of Texas seeking preliminary injunctive relief and treble damages for willful infringement.
[Note: No reserve recorded on balance sheet; omitted from Pitch Deck Slide 9.]

========================================================================
DOCUMENT 4.4: SUBORDINATED CONVERTIBLE BRIDGE NOTE PURCHASE AGREEMENT
========================================================================
Lender: Meridian Debt Partners Fund III, L.P.
Principal Amount: $2,500,000 | Issue Date: April 10, 2025 | Interest: 12% PIK per annum
Maturity Date: April 10, 2026 (Default penalty interest: 18% per annum)

Section 5.4 (Sale of the Company / Change of Control Payoff):
Upon consummation of any Change of Control or Deemed Liquidation Event prior to qualified equity conversion, the Company shall pay Lender in cash an amount equal to TWO TIMES (2.0x) the aggregate outstanding Principal plus all accrued and unpaid interest (minimum payoff: $5,000,000 principal multiple + ~$340,000 accrued interest = $5,340,000), senior in priority to all Preferred and Common Stock distributions.
`;

const GOVERNANCE_TEXT = `HELIOS CLOUD LOGISTICS INC. — BOARD MINUTES, CAP TABLE & TAX COMPLIANCE EXTRACT
DATA ROOM FOLDER: 02_CORPORATE_GOVERNANCE

========================================================================
DOCUMENT 2.1: UNANIMOUS WRITTEN CONSENT OF THE BOARD OF DIRECTORS
========================================================================
Action: Authorization of $2,500,000 Subordinated Convertible Bridge Note with Meridian Debt Partners Fund III, L.P.
Date: April 8, 2025

Protective Provisions Requirement (Amended & Restated Certificate of Incorporation, Article IV, Section 3.3):
Incurrence of indebtedness exceeding $500,000 requires BOTH unanimous written consent of the Board of Directors AND written consent of the Series A Preferred Director.

SIGNATURE PAGE:
1. David K. Holloway (Founder & CEO Director): /s/ David K. Holloway — Signed April 8, 2025
2. Jonathan Park (Independent Director): /s/ Jonathan Park — Signed April 8, 2025
3. Evelyn Cho (Series A Preferred Director, Northstar Ventures): _______________________ [MISSING SIGNATURE — UNSIGNED]

[Governance Note: Because Series A Preferred Director consent was never obtained, the Bridge Note was issued in technical breach of the Charter protective provisions, creating potential rescission or breach-of-fiduciary-duty exposure.]

========================================================================
DOCUMENT 2.2: EQUITY INCENTIVE PLAN & SECTION 409A VALUATION LOG
========================================================================
- Prior 409A Valuation (dated Jan 15, 2024): $0.18 per common share (expired Jan 15, 2025).
- Updated 409A Valuation (dated March 1, 2025, reflecting Series B term sheet discussions): $1.42 per common share.
- Option Grants Issued June 18, 2025: Board granted 420,000 incentive stock options to 19 employees (including VP Sales and Head of Engineering) at an exercise price of $0.18 per share using the expired 2024 valuation.
- Estimated IRS Section 409A Discounted Option Exposure: ~$520,800 aggregate spread, triggering immediate income recognition, 20% federal penalty tax + interest on affected employees, employer payroll tax withholding failure penalties, and likely employee make-whole indemnity demands (~$380K–$650K employer exposure).

========================================================================
DOCUMENT 2.3: STATE OF DELAWARE — FRANCHISE TAX & GOOD STANDING NOTICE
========================================================================
Date: December 2, 2025
Notice from Delaware Secretary of State (Division of Corporations):
Helios Cloud Logistics Inc. (File No. 6492817) is delinquent on FY2024 and Q1–Q3 FY2025 Franchise Tax filings and penalties totaling $48,200.
Status: VOID / NOT IN GOOD STANDING pending full payment and filing of overdue annual reports.
[Note: Contradicts Pitch Deck Slide 9 representation of "Clean corporate structure in good standing in Delaware."]
`;

function byteSize(str: string): number {
  return new TextEncoder().encode(str).length;
}

export const SAMPLE_DEAL_NAME = 'Project Helios (Helios Cloud Logistics Inc.)';

export function createSampleDealDocuments(): DealDocument[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'sample-pitch-deck',
      name: 'Helios_Acquisition_Pitch_Deck_Q1_2026.txt',
      category: 'pitch_deck',
      mimeType: 'text/plain',
      sizeBytes: byteSize(PITCH_DECK_TEXT),
      contentText: PITCH_DECK_TEXT,
      addedAt: now,
      source: 'sample',
    },
    {
      id: 'sample-financials',
      name: 'Helios_FY2025_Audited_Financials.csv',
      category: 'financials',
      mimeType: 'text/csv',
      sizeBytes: byteSize(FINANCIALS_CSV),
      contentText: FINANCIALS_CSV,
      addedAt: now,
      source: 'sample',
    },
    {
      id: 'sample-contracts',
      name: 'Helios_Material_Contracts_And_Legal_Notices.txt',
      category: 'legal',
      mimeType: 'text/plain',
      sizeBytes: byteSize(LEGAL_CONTRACTS_TEXT),
      contentText: LEGAL_CONTRACTS_TEXT,
      addedAt: now,
      source: 'sample',
    },
    {
      id: 'sample-governance',
      name: 'Helios_Board_Consents_409A_And_Tax_Extract.txt',
      category: 'legal',
      mimeType: 'text/plain',
      sizeBytes: byteSize(GOVERNANCE_TEXT),
      contentText: GOVERNANCE_TEXT,
      addedAt: now,
      source: 'sample',
    },
  ];
}
