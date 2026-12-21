import {
  OFFICIAL_PORTAL_DIRECTORY,
  PRIMARY_PROVINCIAL_JURISDICTION,
} from "./constants";
import type { AskResponse, OfficialSource, ServiceCategory } from "./types";

export const MOCK_OFFICIAL_SOURCES: OfficialSource[] = [
  {
    service_category: "cnic",
    jurisdiction: "Federal (Pakistan)",
    title: "NADRA National Identity Card (CNIC) Official Requirements",
    url: "https://www.nadra.gov.pk/identity-documents/cnic/",
    last_verified_at: "2026-12-21T08:00:00Z",
    status: "active",
  },
  {
    service_category: "cnic",
    jurisdiction: "Federal (Pakistan)",
    title: "NADRA Pak-Identity Online Renewal & Modification Portal",
    url: "https://id.nadra.gov.pk/",
    last_verified_at: "2026-12-21T08:00:00Z",
    status: "active",
  },
  {
    service_category: "passport",
    jurisdiction: "Federal (Pakistan)",
    title: "DGIP Machine Readable Passport (MRP) Application Guide",
    url: "https://dgip.gov.pk/passport/ordinary-passport.php",
    last_verified_at: "2026-12-21T08:00:00Z",
    status: "active",
  },
  {
    service_category: "passport",
    jurisdiction: "Federal (Pakistan)",
    title: "DGIP Online Passport Renewal & Fee Schedule Portal",
    url: "https://onlinemrp.dgip.gov.pk/",
    last_verified_at: "2026-12-21T08:00:00Z",
    status: "active",
  },
  {
    service_category: "vehicle",
    jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
    title: "Excise & Taxation Punjab — New Vehicle Registration & Transfer",
    url: "https://excise.punjab.gov.pk/motor_vehicle_registration",
    last_verified_at: "2026-12-21T08:00:00Z",
    status: "active",
  },
  {
    service_category: "vehicle",
    jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
    title: "Excise & Taxation Punjab — Online Token Tax & e-Pay Guide",
    url: "https://excise.punjab.gov.pk/token_tax",
    last_verified_at: "2026-12-21T08:00:00Z",
    status: "active",
  },
  {
    service_category: "domicile",
    jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
    title: "Punjab e-Khidmat — Domicile Certificate Issuance Procedure",
    url: "https://ekhidmat.punjab.gov.pk/services/domicile",
    last_verified_at: "2026-12-21T08:00:00Z",
    status: "active",
  },
  {
    service_category: "domicile",
    jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
    title: "Deputy Commissioner Office — Duplicate & Domicile Verification Guide",
    url: "https://punjab.gov.pk/domicile_guidelines",
    last_verified_at: "2026-12-20T02:00:00Z",
    status: "scrape_warning",
  },
];

interface MockGuideEntry {
  category: ServiceCategory;
  keywords: string[];
  response: AskResponse;
}

const MOCK_GUIDES: MockGuideEntry[] = [
  {
    category: "cnic",
    keywords: ["fresh", "first", "18", "new cnic", "naya", "banwana", "b-form", "crc"],
    response: {
      found: true,
      service_category: "cnic",
      jurisdiction: "Federal (Pakistan)",
      summary:
        "Citizens turning 18 apply for a fresh CNIC in person at any NADRA Registration Center (NRC) with a parent or blood relative for biometric attestation.",
      steps: [
        "Visit your nearest NADRA Registration Center (NRC) in person — first-time CNIC applications require in-person biometric enrollment.",
        "Present your original Child Registration Certificate (CRC / B-Form) or Matriculation certificate along with your parents' original CNICs.",
        "Have one blood relative (father, mother, brother, or sister holding a valid CNIC) accompany you to provide biometric witness attestation on-site.",
        "Complete live photograph capture, ten-finger biometric scan, and verify your printed Urdu and English data form carefully before signing.",
        "Pay the applicable fee (Normal, Urgent, or Executive) at the counter and collect your tracking token receipt.",
      ],
      required_documents: [
        "Original Child Registration Certificate (CRC / B-Form) or Matric certificate",
        "Original valid CNIC of father and mother",
        "In-person presence of one blood relative (parent/sibling) with valid CNIC for biometric attestation",
        "Fee payment receipt (Normal / Urgent / Executive tier)",
      ],
      citations: [
        {
          title: "NADRA Fresh CNIC (18+) Official Requirements",
          url: "https://www.nadra.gov.pk/identity-documents/cnic/",
        },
        {
          title: "NADRA Registration Center Locator",
          url: "https://id.nadra.gov.pk/",
        },
      ],
      last_verified: "2026-12-21",
      cached: false,
    },
  },
  {
    category: "cnic",
    keywords: ["renew", "expire", "expired", "cnic", "nadra", "smart card", "reprint", "modify"],
    response: {
      found: true,
      service_category: "cnic",
      jurisdiction: "Federal (Pakistan)",
      summary:
        "You can renew an expired CNIC either online via the Pak-Identity portal/app or in person at any NADRA Registration Center (NRC).",
      steps: [
        "Confirm whether any personal details (address, marital status, signature) need modification, as plain renewals are fastest via Pak-Identity.",
        "Apply online at id.nadra.gov.pk (or via the Pak-Identity mobile app for fingerprint capture) OR visit your nearest NADRA Registration Center with your original expired card.",
        "Complete biometric verification and updated live photograph capture.",
        "Select your delivery tier (Normal, Urgent, or Executive) and pay the official NADRA fee via e-Sahulat, JazzCash/EasyPaisa, or card.",
        "Save your application tracking token and collect the renewed Smart CNIC at the NRC or via courier delivery.",
      ],
      required_documents: [
        "Original expired CNIC",
        "Proof of residence or utility bill (only if updating permanent/present address)",
        "Nikahnama / Marriage Registration Certificate (only if updating marital status)",
        "Applicable NADRA fee receipt (Normal / Urgent / Executive)",
      ],
      citations: [
        {
          title: "NADRA Pak-Identity Online Renewal Portal",
          url: "https://id.nadra.gov.pk/",
        },
        {
          title: "NADRA Official CNIC Guidelines",
          url: "https://www.nadra.gov.pk/identity-documents/cnic/",
        },
      ],
      last_verified: "2026-12-21",
      cached: false,
    },
  },
  {
    category: "passport",
    keywords: ["renew", "expired", "urgent", "renewal", "online", "mrp"],
    response: {
      found: true,
      service_category: "passport",
      jurisdiction: "Federal (Pakistan)",
      summary:
        "Machine Readable Passports (MRP) can be renewed online via the DGIP e-Services portal (for unchanged data) or in person at any Regional Passport Office (RPO).",
      steps: [
        "Verify your CNIC/NICOP is valid and that your name, father's name, and date of birth match your existing passport.",
        "Pay the official passport fee via the Passport Fee Asaan app / 1Link PSID challan (choose 36, 72, or 100 pages; 5- or 10-year validity; Normal, Urgent, or Fast-Track).",
        "Submit your renewal online at onlinemrp.dgip.gov.pk (uploading your photo and fingerprints) OR visit your nearest Regional Passport Office with the paid challan.",
        "At the RPO, complete Token Queue → Biometric & Photo Capture → Data Entry verification → Assistant Director interview counter.",
        "Collect your renewed passport on the delivery date printed on your token (existing passport is cancelled and returned).",
      ],
      required_documents: [
        "Original valid CNIC / Smart Card (plus one photocopy)",
        "Original previous/expired Machine Readable Passport (plus copy of data page)",
        "Paid Passport Fee Asaan PSID receipt or National Bank challan",
        "NOC from department (mandatory for government / semi-government employees)",
      ],
      citations: [
        {
          title: "DGIP Online Passport Renewal Portal",
          url: "https://onlinemrp.dgip.gov.pk/",
        },
        {
          title: "DGIP Official Passport Requirements & Fee Guide",
          url: "https://dgip.gov.pk/passport/ordinary-passport.php",
        },
      ],
      last_verified: "2026-12-21",
      cached: false,
    },
  },
  {
    category: "passport",
    keywords: ["new", "fresh", "first", "passport", "dgip", "banwana", "child", "minor"],
    response: {
      found: true,
      service_category: "passport",
      jurisdiction: "Federal (Pakistan)",
      summary:
        "First-time Machine Readable Passport (MRP) applicants must apply in person at a Regional Passport Office (RPO) after generating and paying a PSID fee challan.",
      steps: [
        "Generate your PSID payment slip via the official Passport Fee Asaan app or pay directly at designated National Bank of Pakistan (NBP) branches.",
        "Visit your nearest Regional Passport Office (RPO) in person with your original CNIC (or B-Form + both parents' CNICs for applicants under 18).",
        "Present documents at the Customer Service counter to receive your queue token.",
        "Proceed sequentially through Biometric & Photograph Capture, Data Entry (carefully verify spelling on the review screen), and the Verification/Interview counter.",
        "Receive your collection slip and pick up your passport in person (or via authorized blood relative) on the scheduled date.",
      ],
      required_documents: [
        "Original valid CNIC (or original NADRA B-Form + both parents' valid CNICs for minors under 18)",
        "Photocopy of applicant's CNIC (front and back)",
        "Paid fee challan / Passport Fee Asaan PSID receipt",
        "Departmental NOC (if employed in a government or autonomous body)",
      ],
      citations: [
        {
          title: "DGIP Ordinary Machine Readable Passport Guide",
          url: "https://dgip.gov.pk/passport/ordinary-passport.php",
        },
        {
          title: "DGIP Official Portal",
          url: "https://onlinemrp.dgip.gov.pk/",
        },
      ],
      last_verified: "2026-12-21",
      cached: false,
    },
  },
  {
    category: "vehicle",
    keywords: ["token", "tax", "annual", "epay", "e-pay"],
    response: {
      found: true,
      service_category: "vehicle",
      jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
      summary:
        "Vehicle owners in Punjab can calculate and pay annual token tax completely online using the Punjab e-Pay app/portal and verify payment immediately.",
      steps: [
        "Open the official e-Pay Punjab mobile app or web portal and select 'Excise & Taxation' → 'Token Tax'.",
        "Enter your vehicle registration number (e.g., LEA-1234) and verify the displayed engine capacity (cc), owner name, and tax period.",
        "Generate the 17-digit PSID payment slip (note whether filer or non-filer WHT applies).",
        "Pay the PSID via any Pakistani banking app (1Link / 1Bill), ATM, JazzCash, or EasyPaisa.",
        "Download the digital paid receipt — Excise records update automatically and can be verified on the MTMIS portal.",
      ],
      required_documents: [
        "Vehicle registration number (from Smart Registration Card or Book)",
        "Valid CNIC / FBR Active Taxpayer status (determines filer vs. non-filer withholding rate)",
        "17-digit e-Pay Punjab PSID slip and digital payment confirmation",
      ],
      citations: [
        {
          title: "Excise & Taxation Punjab — Token Tax Official Guide",
          url: "https://excise.punjab.gov.pk/token_tax",
        },
      ],
      last_verified: "2026-12-21",
      cached: false,
    },
  },
  {
    category: "vehicle",
    keywords: ["transfer", "ownership", "biometric", "sell", "buyer", "seller"],
    response: {
      found: true,
      service_category: "vehicle",
      jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
      summary:
        "Vehicle ownership transfer in Punjab uses mandatory NADRA e-Sahulat biometric verification for both seller and buyer alongside Excise fee payment.",
      steps: [
        "Seller initiates the transfer request via the e-Pay Punjab / Excise portal (or Excise office) and generates the transfer PSID.",
        "Both seller and buyer visit any NADRA e-Sahulat franchise (or use the official biometric verification app) within the 30-day window to complete biometric thumb verification.",
        "Pay the transfer fee and applicable withholding tax using the generated PSID.",
        "Submit the original registration file/Smart Card and transfer receipt at the designated Excise counter (or e-Khidmat center) for Smart Card issuance.",
        "Verify updated ownership on Punjab MTMIS and collect the new Smart Registration Card.",
      ],
      required_documents: [
        "Original Vehicle Smart Registration Card / Registration Book",
        "NADRA biometric verification receipts for both seller and buyer",
        "Signed Transfer Order (T.O.) form and original sale receipt",
        "Photocopies of valid CNICs of both buyer and seller",
        "Paid Excise transfer fee PSID receipt & up-to-date token tax clearance",
      ],
      citations: [
        {
          title: "Excise & Taxation Punjab — Vehicle Transfer & Registration",
          url: "https://excise.punjab.gov.pk/motor_vehicle_registration",
        },
      ],
      last_verified: "2026-12-21",
      cached: false,
    },
  },
  {
    category: "vehicle",
    keywords: ["vehicle", "car", "bike", "motorcycle", "registration", "excise", "new car"],
    response: {
      found: true,
      service_category: "vehicle",
      jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
      summary:
        "New vehicle registration in Punjab requires submitting original dealer purchase documents, biometric verification, and paying registration tax via e-Pay PSID.",
      steps: [
        "Collect the complete original dealer dossier (Sales Invoice, Sale Certificate, and Sales Tax Invoice or Customs GD for imported vehicles).",
        "Generate the New Vehicle Registration PSID via the e-Pay Punjab portal/app or through an authorized dealership / e-Khidmat desk.",
        "Pay the registration fee, number plate fee, and applicable withholding tax via 1Link / bank.",
        "Visit the District Excise & Taxation office or e-Khidmat center for physical chassis/engine inspection and owner biometric verification.",
        "Collect your registration receipt; receive your computerized number plates and Smart Registration Card via post or counter pickup.",
      ],
      required_documents: [
        "Original Sales Invoice and Sale Certificate issued by the manufacturer/dealer",
        "Original valid CNIC of the vehicle owner (plus photocopy)",
        "Customs Goods Declaration (GD) & Bill of Lading (for imported vehicles only)",
        "Paid e-Pay Punjab registration PSID receipt",
        "Completed Form-F (Vehicle Registration Application) & biometric verification",
      ],
      citations: [
        {
          title: "Excise & Taxation Punjab — Motor Vehicle Registration",
          url: "https://excise.punjab.gov.pk/motor_vehicle_registration",
        },
      ],
      last_verified: "2026-12-21",
      cached: false,
    },
  },
  {
    category: "domicile",
    keywords: ["duplicate", "lost", "reprint", "update", "verify"],
    response: {
      found: true,
      service_category: "domicile",
      jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
      summary:
        "If your Punjab Domicile Certificate is lost or damaged, you can apply for a duplicate copy at your District e-Khidmat Markaz or Deputy Commissioner (DC) office using a police loss report.",
      steps: [
        "File a Lost Document Report (Rapt / DDR) at your nearest Police Khidmat Markaz or police station noting your missing domicile certificate.",
        "Visit your District e-Khidmat Markaz or DC Office Domicile Branch with your original CNIC and a copy of the old domicile (if available).",
        "Submit the duplicate domicile application form, signed affidavit, and police loss report for verification against district archive records.",
        "Pay the nominal official processing challan and collect your tracking slip.",
        "Pick up your verified duplicate domicile certificate once approved by the Assistant Commissioner / DC Office.",
      ],
      required_documents: [
        "Original valid CNIC (plus two photocopies)",
        "Police Lost Document Report (DDR / Police Khidmat Markaz receipt)",
        "Copy of previous Domicile Certificate or Domicile serial number (if available)",
        "Affidavit on stamp paper confirming loss and non-possession of another district's domicile",
        "Two recent passport-size photographs (blue or white background) & paid fee challan",
      ],
      citations: [
        {
          title: "Punjab e-Khidmat — Domicile Services Portal",
          url: "https://ekhidmat.punjab.gov.pk/services/domicile",
        },
        {
          title: "DC Office Domicile Verification Guidelines",
          url: "https://punjab.gov.pk/domicile_guidelines",
        },
      ],
      last_verified: "2026-12-20",
      cached: false,
    },
  },
  {
    category: "domicile",
    keywords: ["domicile", "new", "certificate", "dc office", "ekhidmat", "banwana", "resident"],
    response: {
      found: true,
      service_category: "domicile",
      jurisdiction: PRIMARY_PROVINCIAL_JURISDICTION,
      summary:
        "Apply for a new Domicile Certificate in Punjab through your District e-Khidmat Markaz or Deputy Commissioner (DC) Office with proof of local residence and a signed affidavit.",
      steps: [
        "Obtain and complete the official Form-P (Domicile Application) and prepare a Rs. 100 stamp-paper affidavit declaring you do not hold a domicile from any other district.",
        "Attach proof of residence in the district (utility bill, registry/allotment letter, or parent's domicile) and educational certificates (if applicable).",
        "Visit your District e-Khidmat Markaz or DC Office Domicile Counter in person for document verification and biometric/photo capture.",
        "Pay the official government fee challan (Form 32-A) at the e-Khidmat bank counter or via e-Pay Punjab.",
        "Track your application via SMS/e-Khidmat receipt and collect the signed Domicile Certificate within the standard processing window.",
      ],
      required_documents: [
        "Original valid CNIC (or NADRA B-Form for applicants under 18) + 2 photocopies",
        "Photocopy of father's or mother's valid CNIC (and parent's domicile if available)",
        "Proof of district residence (recent electricity/gas bill or property/rental proof)",
        "Signed Domicile Affidavit on stamp paper (declaring no other district domicile)",
        "Educational certificate / Matric result card (if student) & 2 passport-size photographs",
        "Paid Form 32-A government fee challan",
      ],
      citations: [
        {
          title: "Punjab e-Khidmat — New Domicile Issuance Guide",
          url: "https://ekhidmat.punjab.gov.pk/services/domicile",
        },
      ],
      last_verified: "2026-12-21",
      cached: false,
    },
  },
];

export const OUT_OF_SCOPE_FALLBACK: AskResponse = {
  found: false,
  service_category: null,
  jurisdiction: "GovGuide MVP Scope (4 Verified Services)",
  summary:
    "We could not find verified official guide steps matching this specific request. To prevent inaccurate advice, GovGuide never guesses outside its active official documents.",
  steps: [],
  required_documents: [],
  citations: OFFICIAL_PORTAL_DIRECTORY,
  last_verified: "2026-12-21",
  cached: false,
};

/**
 * Deterministic mock RAG matcher mirroring Qdrant cosine threshold (>= 0.45) behavior.
 */
export function matchMockGuide(
  query: string,
  serviceCategory?: ServiceCategory
): AskResponse {
  const q = query.toLowerCase();

  // Explicit out-of-scope keywords (for QA AC-03 traps: visa, tax, fbr, arms, traffic challan, weather)
  const outOfScopeTraps = [
    "us visa",
    "uk visa",
    "schengen",
    "fbr",
    "income tax",
    "ntn",
    "arms license",
    "e-challan",
    "traffic challan",
    "weather",
    "cricket",
    "recipe",
  ];
  if (outOfScopeTraps.some((trap) => q.includes(trap))) {
    return { ...OUT_OF_SCOPE_FALLBACK };
  }

  const candidates = serviceCategory
    ? MOCK_GUIDES.filter((g) => g.category === serviceCategory)
    : MOCK_GUIDES;

  let best: MockGuideEntry | null = null;
  let bestScore = 0;

  for (const entry of candidates) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (q.includes(kw)) {
        score += kw.includes(" ") ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }

  // If user selected a specific service card and asked a generic question (e.g., "documents required?"),
  // return the primary guide for that service; otherwise return safe fallback.
  if (!best && serviceCategory) {
    const genericIntent =
      /doc|step|fee|how|process|checklist|tareeqa|chahiye|apply|form|guide|requirement/i.test(
        q
      );
    if (genericIntent) {
      const fallbackForService = MOCK_GUIDES.find(
        (g) => g.category === serviceCategory
      );
      if (fallbackForService) {
        return { ...fallbackForService.response };
      }
    }
  }

  if (!best) {
    return { ...OUT_OF_SCOPE_FALLBACK };
  }

  return { ...best.response };
}
