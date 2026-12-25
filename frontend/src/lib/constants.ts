import type { Citation, ReportIssueType, ServiceCategory } from "./types";

/**
 * Single configurable provincial jurisdiction for Vehicle & Domicile (SRS C2 mitigation).
 * Change this single constant if the team locks Islamabad (ICT) or KP instead of Punjab.
 */
export const PRIMARY_PROVINCIAL_JURISDICTION = "Khyber Pakhtunkhwa";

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
