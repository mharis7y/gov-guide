import type { Citation, ReportIssueType, ServiceCategory } from "./types";

/**
 * Single configurable provincial jurisdiction for Vehicle & Domicile (SRS C2 mitigation).
 * Change this single constant if the team locks Islamabad (ICT) or KP instead of Punjab.
 */
export const PRIMARY_PROVINCIAL_JURISDICTION = "Khyber Pakhtunkhwa";

export interface SubServiceItem {
  title: string;
  summary: string;
  sampleQuery: string;
}

export interface ServiceMeta {
  id: ServiceCategory;
  departmentSlug: "nadra" | "dgip_passport" | "vehicle_traffic" | "domicile";
  name: string;
  shortTitle: string;
  authority: string;
  jurisdiction: string;
  jurisdictionBadge: string;
  description: string;
  officialPortalUrl: string;
  samplePrompts: string[];
  subServices: SubServiceItem[];
}

export const SERVICE_LIST: ServiceMeta[] = [
  {
    id: "cnic",
    departmentSlug: "nadra",
    name: "CNIC Services",
    shortTitle: "CNIC (NADRA)",
    authority: "NADRA",
    jurisdiction: "Federal (Pakistan)",
    jurisdictionBadge: "Federal • Nationwide",
    description: "Fresh 18+ registration, expired card renewal, and modification or reprint checklists.",
    officialPortalUrl: "https://www.nadra.gov.pk/identityDocument/cnic",
    samplePrompts: [
      "How do I renew an expired CNIC?",
      "What if someone is 21 with no B-Form and no Birth Certificate?",
      "How to change or correct name or DOB on CNIC?",
    ],
    subServices: [
      {
        title: "Fresh CNIC (18+)",
        summary: "First-time registration with B-Form (CRC) or Birth Certificate & parent/sibling biometrics.",
        sampleQuery: "How do I apply for a fresh CNIC at age 18+?",
      },
      {
        title: "CNIC Renewal",
        summary: "Renew an expired CNIC at any NADRA Registration Centre or online via PakID.",
        sampleQuery: "How do I renew an expired CNIC?",
      },
      {
        title: "Modification / Correction",
        summary: "Update or correct Name, Date of Birth, or address with supporting documents & affidavit.",
        sampleQuery: "How to change or correct name or DOB on CNIC?",
      },
      {
        title: "Reprint / Lost CNIC",
        summary: "Replace a lost or damaged CNIC under Rule 12 (NIC Rules 2002) via NRC or PakID.",
        sampleQuery: "How do I apply for a lost or damaged CNIC reprint?",
      },
      {
        title: "NICOP (Overseas)",
        summary: "National Identity Card for Overseas Pakistanis / dual nationals via PakID.",
        sampleQuery: "How do overseas Pakistanis apply for or renew NICOP?",
      },
    ],
  },
  {
    id: "passport",
    departmentSlug: "dgip_passport",
    name: "Passport Services",
    shortTitle: "Passport (DGIP)",
    authority: "DGIP",
    jurisdiction: "Federal (Pakistan)",
    jurisdictionBadge: "Federal • Nationwide",
    description: "New Machine Readable Passport (MRP), online renewal, and official/govt servant rules.",
    officialPortalUrl: "https://dgip.gov.pk/eServices/online-passport.php",
    samplePrompts: [
      "What is the step-by-step process for online passport renewal?",
      "I am a government servant, how do I apply for an official passport?",
      "Documents required for minor or lost passport",
    ],
    subServices: [
      {
        title: "New Adult Passport (MRP)",
        summary: "Fresh Machine Readable Passport (Normal/Urgent) with valid CNIC and fee challan.",
        sampleQuery: "What is the step-by-step process for a new adult passport?",
      },
      {
        title: "Online Passport Renewal",
        summary: "Renew eligible expired or expiring MRP online via DGIP e-Services portal.",
        sampleQuery: "What is the step-by-step process for online passport renewal?",
      },
      {
        title: "Minor / Newborn Passport",
        summary: "Child passport using NADRA B-Form (CRC), parent CNIC, and guardianship rules.",
        sampleQuery: "What documents are required for a minor or newborn passport?",
      },
      {
        title: "Official / Govt Servant",
        summary: "Ordinary passport with departmental NOC or Official Passport under SRO 1139(I)/2023.",
        sampleQuery: "I am a government servant, how do I apply for an official passport?",
      },
      {
        title: "Lost / Damaged Passport",
        summary: "FIR/lost report at police station, declaration, and loss-category fee rules.",
        sampleQuery: "What is the process for a lost or damaged passport?",
      },
    ],
  },
  {
    id: "vehicle",
    departmentSlug: "vehicle_traffic",
    name: "Vehicle Registration",
    shortTitle: "Vehicle & Token Tax",
    authority: "KP Excise & Taxation",
    jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
    jurisdictionBadge: PRIMARY_PROVINCIAL_JURISDICTION,
    description: "New vehicle registration documents, annual token tax renewal, and ownership transfer steps.",
    officialPortalUrl: "https://www.kpexcise.gov.pk/new/mvtax/",
    samplePrompts: [
      "How to pay annual vehicle token tax in KP?",
      "Required documents for new vehicle registration",
      "Steps and documents for vehicle ownership transfer",
    ],
    subServices: [
      {
        title: "New Vehicle Registration",
        summary: "Sales invoice, dealer delivery letter, customs docs (if imported), & engine cc slab check.",
        sampleQuery: "What documents are required for new vehicle registration in KP?",
      },
      {
        title: "Annual Token Tax Renewal",
        summary: "Verify Filer/Non-Filer tax slab and pay digitally via e-Citizen / Paymir PSID.",
        sampleQuery: "How to pay annual vehicle token tax in KP?",
      },
      {
        title: "Ownership Transfer",
        summary: "Original smart card/book, transfer deed, buyer & seller CNICs, and biometrics.",
        sampleQuery: "What are the steps and documents for vehicle ownership transfer in KP?",
      },
      {
        title: "Smart Card & Number Plates",
        summary: "Physical inspection at district Excise office and smart card / plate collection.",
        sampleQuery: "How to get vehicle smart card and number plates in KP?",
      },
    ],
  },
  {
    id: "domicile",
    departmentSlug: "domicile",
    name: "Domicile Certificate",
    shortTitle: "Domicile (KP)",
    authority: "DC Office / KP CFC",
    jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
    jurisdictionBadge: PRIMARY_PROVINCIAL_JURISDICTION,
    description: "New domicile application checklist, CFC/e-Domicile submission workflow, and fallbacks.",
    officialPortalUrl: "https://pmru.kp.gov.pk/e-domicile.php",
    samplePrompts: [
      "What documents are required for a KP domicile certificate?",
      "How to apply for e-Domicile if parents domicile is unavailable?",
      "Step-by-step submission and tracking at CFC",
    ],
    subServices: [
      {
        title: "New Domicile Application",
        summary: "CNIC/B-Form, parent CNIC & domicile, residence proof, and bilingual CFC form.",
        sampleQuery: "What documents are required for a new KP domicile certificate?",
      },
      {
        title: "KP E-Domicile Online",
        summary: "Online submission and application tracking via PMRU KP E-Domicile workflow.",
        sampleQuery: "How do I apply online and track my KP E-Domicile application?",
      },
      {
        title: "Alternate Residence Proof",
        summary: "DC/CFC fallback guidelines when parents domicile is unavailable.",
        sampleQuery: "How to apply for KP domicile if parents domicile is unavailable?",
      },
      {
        title: "CFC In-Person Submission",
        summary: "District Citizen Facilitation Center / DC Office verification and certificate collection.",
        sampleQuery: "What is the step-by-step submission process at KP CFC?",
      },
    ],
  },
];

export const SERVICE_MAP: Record<ServiceCategory, ServiceMeta> = Object.fromEntries(
  SERVICE_LIST.map((item) => [item.id, item])
) as Record<ServiceCategory, ServiceMeta>;

export const DEFAULT_SAMPLE_PROMPTS: { label: string; category: ServiceCategory }[] = [
  { label: "Documents to renew an expired CNIC", category: "cnic" },
  { label: "Step-by-step process for a new passport", category: "passport" },
  { label: "How to pay annual vehicle token tax", category: "vehicle" },
  { label: "Checklist for a new domicile certificate", category: "domicile" },
];

export const SEARCH_PLACEHOLDERS: string[] = [
  "Ask how to renew an expired CNIC at NADRA...",
  "Ask what documents are required for a new passport...",
  "Ask how to pay annual vehicle token tax...",
  "Ask for the new domicile certificate checklist...",
];

export const OFFICIAL_PORTAL_DIRECTORY: Citation[] = [
  { title: "NADRA CNIC Official Portal", url: "https://www.nadra.gov.pk/identityDocument/cnic" },
  { title: "DGIP Online Passport Portal", url: "https://dgip.gov.pk/eServices/online-passport.php" },
  { title: "KP Excise & Taxation MV Tax Portal", url: "https://www.kpexcise.gov.pk/new/mvtax/" },
  { title: "KP E-Domicile & CFC Portal", url: "https://pmru.kp.gov.pk/e-domicile.php" },
];

export const REPORT_ISSUE_OPTIONS: {
  value: ReportIssueType;
  label: string;
  hint: string;
}[] = [
  {
    value: "fee_changed",
    label: "Fee Changed",
    hint: "Processing or challan fee differs from current official schedule.",
  },
  {
    value: "docs_changed",
    label: "Document List Changed",
    hint: "A required document was added, removed, or updated at the office.",
  },
  {
    value: "broken_link",
    label: "Broken Official Link",
    hint: "One of the cited government portal URLs does not load.",
  },
  {
    value: "other",
    label: "Other Procedure Update",
    hint: "Office timing, biometric step, or jurisdiction note is outdated.",
  },
];

export const MAX_QUERY_LENGTH = 300;
export const MIN_QUERY_LENGTH = 3;
export const MAX_REPORT_NOTE_LENGTH = 250;
