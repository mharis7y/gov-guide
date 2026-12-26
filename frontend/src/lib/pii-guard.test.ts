import test from "node:test";
import assert from "node:assert/strict";
import { scanForPII, stripPIIFromQuery } from "./pii-guard";
import { matchMockGuide } from "./mock-data";

test("blocks dashed 13-digit CNIC numbers", () => {
  const res = scanForPII("My CNIC is 35202-1234567-1 how to renew?");
  assert.equal(res.blocked, true);
  assert.equal(res.detectedType, "cnic");
});

test("blocks undashed 13-digit CNIC numbers", () => {
  const res = scanForPII("Check renewal for 6110198765432");
  assert.equal(res.blocked, true);
  assert.equal(res.detectedType, "cnic");
});

test("blocks Pakistani passport numbers (uppercase and lowercase)", () => {
  const upper = scanForPII("Renew passport AB1234567 urgent");
  assert.equal(upper.blocked, true);
  assert.equal(upper.detectedType, "passport");

  const lower = scanForPII("my passport number is pk7654321");
  assert.equal(lower.blocked, true);
  assert.equal(lower.detectedType, "passport");
});

test("blocks OTP codes when paired with OTP context keywords", () => {
  const after = scanForPII("NADRA sent OTP 482910 what do I do?");
  assert.equal(after.blocked, true);
  assert.equal(after.detectedType, "otp");

  const before = scanForPII("918273 is my verification code for Pak-Identity");
  assert.equal(before.blocked, true);
  assert.equal(before.detectedType, "otp");
});

test("allows legitimate procedural numbers without false positives", () => {
  const safeQueries = [
    "How to apply for a fresh CNIC at age 18?",
    "Fee for 36 pages 5 year urgent passport renewal",
    "Annual token tax for 1300cc car in Punjab",
    "Form 32-A challan for new domicile certificate",
  ];
  for (const q of safeQueries) {
    const res = scanForPII(q);
    assert.equal(res.blocked, false, `Unexpected PII block on: ${q}`);
  }
});

test("stripPIIFromQuery removes personal identifiers while preserving question", () => {
  const cleaned = stripPIIFromQuery("My CNIC is 35202-1234567-1 how to renew?");
  assert.equal(scanForPII(cleaned).blocked, false);
  assert.match(cleaned, /how to renew\?/i);
});

test("mock matcher returns safe fallback for out-of-scope traps (AC-03)", () => {
  const res = matchMockGuide("How to file FBR income tax return and NTN?");
  assert.equal(res.found, false);
  assert.ok(res.citations.length > 0);
});

test("mock matcher returns grounded response with mandatory citations for all 4 services", () => {
  const cases = [
    { q: "Renew expired CNIC", cat: "cnic" as const },
    { q: "New passport documents", cat: "passport" as const },
    { q: "Pay annual token tax", cat: "vehicle" as const },
    { q: "New domicile certificate checklist", cat: "domicile" as const },
  ];
  for (const c of cases) {
    const res = matchMockGuide(c.q, c.cat);
    assert.equal(res.found, true);
    assert.equal(res.service_category, c.cat);
    assert.ok(res.steps.length >= 3);
    assert.ok(res.required_documents.length >= 3);
    assert.ok(res.citations.length >= 1);
    assert.match(res.last_verified, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test("blocks CNIC numbers written with spaces", () => {
  for (const text of ["my cnic 35202 1234567 1", "CNIC 35202 - 1234567 - 1"]) {
    const res = scanForPII(text);
    assert.equal(res.blocked, true, text);
    assert.equal(res.detectedType, "cnic");
  }
});

test("blocks Pakistani mobile numbers", () => {
  for (const text of [
    "call me on 03001234567",
    "0300-1234567",
    "+92 300 1234567",
    "+923001234567",
    "0092 300 1234567",
  ]) {
    const res = scanForPII(text);
    assert.equal(res.blocked, true, text);
    assert.equal(res.detectedType, "phone");
  }
});

test("does not block normal fee and number questions", () => {
  for (const text of [
    "What is the fee Rs 12500 for a 36 page 5 year passport?",
    "token tax for a 1600 cc car in 2026",
    "NADRA helpline 1777",
    "Section 231B rate 6% for 1801 to 2000 cc",
  ]) {
    assert.equal(scanForPII(text).blocked, false, text);
  }
});

test("stripPIIFromQuery removes a phone number and keeps the question", () => {
  const out = stripPIIFromQuery("How do I renew my passport? call 0300-1234567");
  assert.equal(scanForPII(out).blocked, false);
  assert.match(out, /renew my passport/);
});
