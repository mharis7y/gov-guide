# Data track review (Noor / Hassan), 25 Dec 2026

Branch: feat/noor-data-integration (merged as PR 3, 25 Dec 2026). Later follow-ups: PR 4 (section sources) and the README data section. Section titles below describe the first PR.

## What changed
1. Embeddings (backend/app/retrieval/pgvector_store.py, core/config.py, .env.example)
   - The team model is gemini-embedding-001 (Qudrat's choice). The code also supports gemini-embedding-2.
   - 001 is sent with taskType (RETRIEVAL_DOCUMENT / RETRIEVAL_QUERY) and outputDimensionality 768. The 768-size vectors are normalised in code, because Google does not normalise them.
   - embedding-2 has no taskType: documents are embedded as "title: <source title> | text: <chunk>", questions as "task: search result | query: <question>".
   - Any vector that is not 768 long is rejected.
   - The OpenRouter embedding fallback is now OFF unless OPENROUTER_EMBEDDING_FALLBACK=true, because vectors from different models cannot be compared.
   - After merging, re-run the seed (python -m app.ingestion.sync_job --seed-local). Old vectors, if any, came from another model.
2. Safe update order (sync_job.seed_curated_guides)
   - New chunks are saved first. Old documents and old chunks are switched to superseded only if all chunks were saved. A failed save keeps the old version active.
   - After a successful save, saved answers for that department are cleared (Hassan's cache_hooks.py, which refuses unknown department names).
   - Chunk version now follows the document version (it was always 1).
3. Daily check (sync_job.check_live_sources, migration supabase/migrations/002_documents_live_hash.sql)
   - Compares each watched page with its previous LIVE hash (new column documents.live_hash, a JSON map of page to hash), not with the curated Markdown hash. The first run saves a baseline and reports nothing. Passport and CNIC now watch the page that holds the fees. A page that cannot be read is logged as "NOT checked", never "unchanged". See "Daily check" at the end.
   - One open drift report per document instead of one per day.
   - Run migration 002 in Supabase before merging.
4. Guides: NADRA fee table, times, renewal, modify, lost card; Passport fees, validity, documents, renewal, lost and damaged. All from official pages read on 25 Dec 2026. The NADRA line "Urgent 5-7 / Executive 2-3 working days" was replaced, because the official fee page says 12 and 6 days.
5. Search test: python -m scripts.search_eval (easy and hard question sets, prints top scores).

## Checked by a person
On 25 Dec 2026 Hassan compared these values with NADRA's official fee page and confirmed them: CNIC renewal fees (Rs 400 normal, Rs 1,150 urgent, Rs 2,150 executive), new Smart NIC fees (Rs 750, Rs 1,500, Rs 2,500) and CNIC processing days (15, 12 and 6). Nothing else has been checked by a person yet: the rest of the CNIC guide (including Smart NIC days 31, 23 and 9, modification, duplicate and lost-card steps), the Passport guide, and the KP Vehicle and Domicile guides were read from the official pages with an automated tool only.

## Verified against official pages (25 Dec 2026)
- NADRA fee page and CNIC page: fees, times, validity, renewal rule, modify rule, lost card, PakID steps, date-of-birth / name / marital-status answers.
- DGI&P passport pages: fees, validity, delivery times, documents (adults and minors), office steps, renewal, lost, damaged, helpline.

## NOT confirmed (left as Qudrat wrote it; needs a source or removal)
NADRA (nadra.md)
- 1.2 Priority/fallback ordering, "Gazetted Officer" attestation, NICOP page link (page not read).
- 1.3 The step counts and step names: the NADRA page shows them as an image we could not read.
- 1.4 Edge Case A: special facility "until 31 December 2026", "women 18+ or men 24+". NADRA's FAQ has a related question but its answer did not open for us.
- 1.5 Edge Case B: Rs 100 stamp paper affidavit, matriculation certificate, FRC, newspaper announcement. The official FAQ only says: a name change needs the birth certificate changed first or a name change deed; a date of birth change needs a Union Council / Cantonment / CDA birth certificate.
- "Court-order cases 30-90 days", and the service channel list (MRVs, e-Sahulat, home delivery).
Passport (dgip_passport.md). On 25 Dec 2026 Hassan pasted the full text of the DGI&P ordinary passport page (last modified 23 Dec 2026) and it was compared with the guide (page text supplied by Hassan, comparison done with an automated tool, not a second person). Result:
- Matches the page: all 8 e-Passport fees, validity (5/10 years, under 15 gets 5), Urgent 5 / Normal 14 working days, documents for adults and minors, renewal, changes, lost (double / quadruple fee, third loss referred), damaged and exhausted pages, office hours, helpline 051-111-344-777, passport.policy@dgip.gov.pk.
- Conflict on the page itself: "Application Priority" says Urgent 5 and Normal 14 working days, but "General Guidelines" says 4 and 10. The guide keeps 5 and 14 and says so. The fees on the page are for the Ordinary e-Passport (the guide says so).
- Fixed in the guide because the page says otherwise: the RPO steps (fee is paid by QR code AFTER the Assistant Director interview, not before); "SMS 9988" removed (the page says track by SMS or the helpline, with no number); "info@dgip.gov.pk" removed (not on the pages we read); the 24/7 list (only some offices have a night shift); minor documents now point to the age rules in 2.7.
- Still NOT confirmed (the Official Passport pathway is not on this page): "Passport Rules 2021 Schedule-III and SRO 1139(I)/2023", the Official Passport document list (a) to (d), "no edits after Assistant Director Go Ahead", and "Official Passports delivered after 4 working days" (4 days appears on the page only for Urgent ordinary passports, in the conflicting General Guidelines line).
Vehicle and Domicile (KP) were rewritten on 25 Dec 2026 from the official KP pages (see the next section). Items we could NOT confirm:
- Vehicle: annual token tax rates, ownership-transfer fees and the document lists for registration, transfer and token renewal are NOT published on the KP Excise Motor Vehicle Tax page. The guide keeps Qudrat's document lists but says they are not confirmed and must be checked with the district Excise office. The e-Citizen Portal (apps.kpexcise.gov.pk) could not be opened from our server (connection error), so we could not read its pages.
- Vehicle: "Paymir", payment by mobile banking / ATM / wallet, and the physical-inspection step were removed (no official page we read says them).
- Vehicle: the advance tax table (filer / non-filer) is printed on the KP Excise page without a date; the page footer says 2024. Check it against FBR before relying on it.
- Vehicle: the "package price" for number plates is not the sum of its four items and the page does not say what it includes. The guide says so.
- Vehicle: the "Rebate for Tax Payers" notification (14 Jan 2025) is listed on the KP Excise site but we could not read its content.
- Domicile: Qudrat's "father's domicile", "utility bill / property record / Patwari verification" and "fee deposit slip via treasury or bank" were removed. The official CFC checklist asks for CNIC or Form-B, photograph, parent CNIC (or death certificate), kinship CNIC or guardian CNIC with court orders, and an NOC only when surrendering another domicile. It does not list residence proof.
- Domicile page check (25 Dec 2026): Hassan pasted the text of the CFC Domicile Certificate page and it was compared with the guide (page text supplied by Hassan, comparison done with an automated tool). Matches: "No Service Charges", 10 working days, issued by the Deputy Commissioner, the four document lists (New, Duplicate, Cancellation/NOC, Correction), the downloadable Domicile Application Form, and the technical support number 091-9225484 / info.cfc@kp.gov.pk. The tick marks for Required and Original did not survive the paste, so which lines are compulsory is not checked. Two differences between the checklist and the FAQ page: (1) the checklist for "Correction in Domicile" has no NOC line, but the FAQ lists NOC for "New Domicile / Correction"; (2) the checklist for "Domicile Cancellation/NOC" has no affidavit, but the FAQ lists an "Affidavit for Domicile Cancellation". The guide shows both and tells people to ask the DC office.
- Domicile tick marks (screenshot from Hassan, 25 Dec 2026, New Domicile rows 1 to 9 only): all nine rows are ticked "Required"; "Original" is ticked only for CNIC front, CNIC back and the photograph; the other six rows show a dash. Row 10 (NOC) was cut off and is not relied on. The portal's "Required" tick on kinship, guardian and court-order rows does not match the FAQ, which splits documents by who applies, so the guide keeps the split by applicant type. Duplicate, Cancellation/NOC and Correction ticks have not been seen.
- Domicile fee: the CFC page says "No Service Charges" (text pasted by Hassan on 25 Dec 2026 matches). The portal's background data (not shown on the page) carries a payment value of 500 on one New Domicile row. We do NOT put 500 in the guide, because citizens do not see it. Someone could ask a DC office whether any fee is ever charged.
- Domicile: the portal data also marks CNIC copies as needing a photocopy and attestation, but the page does not show this, so the guide no longer says it. Home delivery and e-payment are listed as "features" on the e-Domicile page; we could not confirm they work in every district.
- Daily check: the CFC checklist page loads its documents and FAQs through background calls, so the daily check cannot see changes to them (see "Daily check" below).

## KP guides: what was checked against official pages (25 Dec 2026)
- KP Excise Motor Vehicle Tax page text (pasted by Hassan on 25 Dec 2026, compared with an automated tool against sections 3.2 to 3.5): registration fee rates, the filer / non-filer advance tax table, the late-registration penalty table and the number plate / registration book prices all match the guide. It is the same text read directly from the website earlier the same day. Page footer says "Copyright 2024".
- RESOLVED (25 Dec 2026): the advance tax table. The KP Excise page shows an older-looking fixed-rupee table (e.g. Rs 10,000 filer / Rs 30,000 non-filer up to 850 cc) that does not appear on the FBR card "Withholding Income Tax Rate Card, updated up to June 30, 2026 as per Finance Act, 2026" (rates read twice with an automated tool; no person has checked them). Section 3.3 now uses the FBR card: 231B(1)/(3) percent of value, 231B(2) fixed rupees (reduced 10% per year since first registration; Rs 20,000 where capacity does not apply and value is Rs 5 million or more), and 231B(2A) fixed rupees. KP Excise's table is mentioned as older-looking.
- Which sub-section applies when is NOT stated on the FBR card. It was taken from the Income Tax Ordinance 2001 text on the FBR website, "amended up to 30.06.2022" (older than the 2026 card): (1) registration, (2) transfer of registration or ownership, (2A) registration of a locally made vehicle sold before registration by its first buyer, (3) the manufacturer's sale of a car or jeep. It could have changed since 2022. The 2022 text also says no (1) or (2) tax is collected after five years from first registration, but the 2026 card is silent, so the guide does not say it.
- Section 234 (added as guide section 3.8): the Ordinance says whoever collects the motor vehicle (token) tax also collects this advance income tax. The guide says plainly that this is a federal amount added to the token tax and NOT the provincial token tax, whose rate is still unknown. The card does not state the period of the "standard" amounts, so the guide does not call them yearly.
- Test change: the easy question "advance tax for a non-filer with a 1600 cc car" now expects "6.00%" (it expected Rs 150,000 from the old table). Run 3 results in eval-results.md were measured on the old text, so the local search test must be run again.
- https://www.kpexcise.gov.pk/new/mvtax/ : registration fee rates, advance tax table, late registration penalty table, number plate / registration book charges.
- https://www.kpexcise.gov.pk/new/ : e-Services list, address, phone, email.
- https://pmru.kp.gov.pk/e-domicile.php : how e-Domicile works, KP Citizen's Portal app, tracking ID.
- https://cfc.kp.gov.pk (checklist, instructions, FAQs, downloads, online verification): fee line, 10 working days, DC issues it, documents for new / correction, duplicate, cancellation.
- Punjab Vehicle and Domicile guides were NOT loaded. They stay on the data-track branch for use only if the team ever changes province.

## Daily check: which pages are watched, and what it can and cannot see (25 Dec 2026)
The check now downloads every page in `LIVE_WATCH` (in `sync_job.py`) and keeps one hash per page in `documents.live_hash` (a small JSON map, still the same TEXT column). An old single-hash baseline is replaced by a fresh baseline, not reported as a change. Tested by downloading the real pages here and looking for our key facts in the text the check receives:

| Guide | Pages watched | Key facts found in that text |
|---|---|---|
| Passport | `dgip.gov.pk/passport/ordinary-passport.php` (fees, 5/14 working days, documents) and the old `eServices/online-passport.php` (steps) | Yes: all eight fees (Rs 9,000 to 40,500), 5 and 14 working days. The old page alone had none of them, which is why the fee page is now first. |
| CNIC | `nadra.gov.pk/feeStructure` (fees, days) and `identityDocument/cnic` (steps) | Yes: 400, 1,150, 2,150, 750, 1,500, 2,500 and the 15/12/6 and 31/23/9 days. The old page alone had no fees. |
| Vehicle | `kpexcise.gov.pk/new/mvtax/` | Yes: registration fee rates, tractor fee, 60-day penalty, number plate prices. NOT the FBR advance tax (the KP page shows an older table) and NOT section 234. |
| Domicile | `cfc.kp.gov.pk/.../CheckList` | **No.** The page is an empty shell (about 1,000 characters). The document list loads separately. |

Limits, written plainly:
- **Domicile changes are not detected.** The log says so, the daily check does not move `last_checked_at` for it, and it is listed under "not fully checked". The three CFC data addresses answered HTTP 500 to a plain request here, so they need the right request from a real browser session. Check domicile by hand.
- **The FBR rate card is not watched.** It is a PDF whose address changes with each budget, so a new card would appear at a new address. Advance tax (3.3, 3.3A, 3.3B) and section 234 (3.8) need a manual check each June.
- **A page that cannot be downloaded is "NOT checked today", never "unchanged".** If some pages of a guide are blocked (NADRA may block GitHub's servers, as it blocked ours), the others are still compared, but the "last checked" date does not move and the summary line lists the guide as not fully checked. Nothing is deleted or changed.
- A changed hash only says the page text changed. A person must read it. Any change in the text, such as a new news line, also counts.
- The daily summary line at the end of the log shows which guides were fully checked.
- **Second download (added 25 Dec 2026).** On the first GitHub Actions run, the KP Excise page saved a baseline and 30 seconds later was reported as changed. Downloading it six more times from another network gave the same bytes every time, with no counter, date or token in it, so the page itself looks stable. The likely cause is one odd answer to one download (a cached or partial page). The check now downloads again, after 20 seconds, any page that differs from its saved hash, and reports a change only if the second download agrees with the first. If the second download matches the saved hash again, it is logged as "Not a change". If the two downloads differ from each other, nothing is saved or reported and the guide is listed as not fully checked. A first baseline is also saved only when two downloads agree. Every download is logged with its length and a short hash.
- A real change that is different on every download (for example a page with a live clock) is never reported. The log line "different text on two downloads" shows it. The fix for that page is to leave the changing part out of the text, not to ignore the page.
- Not tested: a real daily run from GitHub Actions.

## Not touched
Auth, admin, frontend, rate limiting, LLM router, retrieval fusion, BM25.

## Section sources (follow-up, 25 Dec 2026)
- A guide used to give ONE link to every chunk, so an answer about the FBR advance tax cited the KP Excise page, and a CNIC fee answer cited the steps page instead of the fee page. Now each section uses the first https link on its own `Source:` / `Sources:` line, and falls back to the guide's link when the section has none. Only that one change is in `chunker.py` (a small helper and two lines). Admin uploads work as before: text without `Source:` lines keeps the link the admin entered.
- Vehicle sections 3.3, 3.3A, 3.3B and 3.8 point at the FBR rate card. Sections 3.3 now says the rates are the FBR's, that the KP Excise site does not publish or confirm them, and that its older table will show different numbers.
- A section with several sources carries only the first link as its citation; the others stay in the text.
- The daily check is not affected: it watches the pages in `LIVE_WATCH`, not the chunk links. The FBR card is still not watched.
- After merging, load the guides again with `python -m app.ingestion.sync_job --seed-local --force`. Without `--force` a guide whose text did not change (CNIC, Passport, Domicile) is skipped and keeps the old links.
