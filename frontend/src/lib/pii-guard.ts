export type PiiType = "cnic" | "passport" | "otp";

export interface PiiScanResult {
  blocked: boolean;
  detectedType: PiiType | null;
  reason: string | null;
}

// SRS FR-05 & AC-04 regex guardrails (mirrored on FastAPI backend)
const CNIC_REGEX = /\b\d{5}-?\d{7}-?\d\b/;
const PASSPORT_REGEX = /\b[A-Za-z]{2}\d{7}\b/;
const OTP_CONTEXT_REGEX =
  /\b(?:otp|one[- ]?time[- ]?password|verification\s*code|sms\s*code|pin\s*code)\b[^\n]{0,24}\b\d{4,6}\b|\b\d{4,6}\b[^\n]{0,24}\b(?:otp|one[- ]?time[- ]?password|verification\s*code|sms\s*code|pin\s*code)\b/i;

export function scanForPII(input: string): PiiScanResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { blocked: false, detectedType: null, reason: null };
  }

  if (CNIC_REGEX.test(trimmed)) {
    return {
      blocked: true,
      detectedType: "cnic",
      reason:
        "Personal 13-digit CNIC number detected. For your privacy, remove your CNIC number before searching — GovGuide never needs personal ID numbers.",
    };
  }

  if (PASSPORT_REGEX.test(trimmed)) {
    return {
      blocked: true,
      detectedType: "passport",
      reason:
        "Personal Passport number detected (e.g., AB1234567). Please remove your passport number — ask your procedure question without personal identifiers.",
    };
  }

  if (OTP_CONTEXT_REGEX.test(trimmed)) {
    return {
      blocked: true,
      detectedType: "otp",
      reason:
        "One-Time Password (OTP) or verification code detected. Never share OTPs or verification codes online.",
    };
  }

  return { blocked: false, detectedType: null, reason: null };
}

/**
 * Strips detected personal ID numbers / OTP digits so citizens can keep their
 * procedural question in one click without retyping.
 */
export function stripPIIFromQuery(input: string): string {
  return input
    .replace(/\b\d{5}-?\d{7}-?\d\b/g, "")
    .replace(/\b[A-Za-z]{2}\d{7}\b/g, "")
    .replace(
      /\b(?:otp|one[- ]?time[- ]?password|verification\s*code|sms\s*code|pin\s*code)\b[^\n]{0,24}\b\d{4,6}\b|\b\d{4,6}\b[^\n]{0,24}\b(?:otp|one[- ]?time[- ]?password|verification\s*code|sms\s*code|pin\s*code)\b/gi,
      ""
    )
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([?,!.])/g, "$1")
    .trim();
}
