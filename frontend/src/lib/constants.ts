import type { Citation, ReportIssueType, ServiceCategory } from "./types";

/**
 * Single configurable provincial jurisdiction for Vehicle & Domicile (SRS C2 mitigation).
 * Change this single constant if the team locks Islamabad (ICT) or KP instead of Punjab.
 */
export const PRIMARY_PROVINCIAL_JURISDICTION = "Punjab (MVP Scope)";

export interface ServiceMeta {
  id: ServiceCategory;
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
    name: "CNIC Services",
    shortTitle: "CNIC (NADRA)",
    authority: "NADRA",
    jurisdiction: "Federal (Pakistan)",
    jurisdictionBadge: "Federal • Nationwide",
    description: "Fresh 18+ registration, expired card renewal, and modification or reprint checklists.",
    officialPortalUrl: "https://id.nadra.gov.pk/",
    samplePrompts: [
      "What documents are needed to renew an expired CNIC?",
      "How do I apply for a fresh CNIC at age 18?",
      "Expire CNIC renew karwane ka tareeqa aur documents?",
    ],
  },
  {
    id: "passport",
    name: "Passport Services",
    shortTitle: "Passport (DGIP)",
    authority: "DGIP",
    jurisdiction: "Federal (Pakistan)",
    jurisdictionBadge: "Federal • Nationwide",
    description: "New Machine Readable Passport (MRP), renewal flow, and Normal vs. Urgent requirements.",
    officialPortalUrl: "https://onlinemrp.dgip.gov.pk/",
    samplePrompts: [
      "What is the step-by-step process for a new passport?",
      "Documents required for urgent passport renewal",
      "Passport renew karwane ke liye kya documents chahiye?",
    ],
  },
  {
    id: "vehicle",
    name: "Vehicle Registration",
    shortTitle: "Vehicle & Token Tax",
    authority: "Excise & Taxation",
    jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
    jurisdictionBadge: PRIMARY_PROVINCIAL_JURISDICTION,
    description: "New vehicle registration documents, annual token tax renewal, and ownership transfer steps.",
    officialPortalUrl: "https://excise.punjab.gov.pk/",
    samplePrompts: [
      "How to pay annual vehicle token tax online?",
      "Required documents for new car registration",
      "Steps to transfer vehicle ownership via biometric verification",
    ],
  },
  {
    id: "domicile",
    name: "Domicile Certificate",
    shortTitle: "Domicile",
    authority: "DC Office / e-Khidmat",
    jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
    jurisdictionBadge: PRIMARY_PROVINCIAL_JURISDICTION,
    description: "New domicile application checklist, office submission workflow, and duplicate/update guidance.",
    officialPortalUrl: "https://ekhidmat.punjab.gov.pk/",
    samplePrompts: [
      "What documents are required for a new domicile certificate?",
      "How to get a duplicate domicile certificate if lost?",
      "Domicile banwane ke liye kya documents lagte hain?",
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
  { title: "NADRA Pak-Identity Official Portal", url: "https://id.nadra.gov.pk/" },
  { title: "DGIP Online Machine Readable Passport", url: "https://onlinemrp.dgip.gov.pk/" },
  { title: "Excise & Taxation Punjab Portal", url: "https://excise.punjab.gov.pk/" },
  { title: "Punjab e-Khidmat Citizen Portal", url: "https://ekhidmat.punjab.gov.pk/" },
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
