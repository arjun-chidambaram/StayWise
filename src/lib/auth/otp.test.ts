import { describe, expect, it } from "vitest";
import {
  formatOtpRequestError,
  formatOtpVerifyError,
  generateEphemeralSignupPassword,
} from "./otp";

describe("STAYWISE 6-digit OTP auth helpers", () => {
  it("generates high-entropy unique ephemeral signup passwords without reusing values", () => {
    const a = generateEphemeralSignupPassword();
    const b = generateEphemeralSignupPassword();
    expect(a.length).toBeGreaterThanOrEqual(24);
    expect(b.length).toBeGreaterThanOrEqual(24);
    expect(a).not.toBe(b);
  });

  it("formats login and signup OTP request errors clearly", () => {
    expect(
      formatOtpRequestError("Signups not allowed for otp", "login", "a@b.com")
    ).toContain("No STAYWISE account found for a@b.com");

    expect(
      formatOtpRequestError("User already registered", "signup", "a@b.com")
    ).toContain("already exists");

    expect(
      formatOtpRequestError("For security purposes, you can only request this after 40 seconds.", "signup", "a@b.com")
    ).toContain("wait a moment");

    expect(
      formatOtpRequestError("Failed to fetch", "login", "a@b.com")
    ).toContain("Network error");
  });

  it("formats expired and incorrect OTP verification errors clearly", () => {
    expect(formatOtpVerifyError("Token has expired or is invalid")).toContain("expired");
    expect(formatOtpVerifyError("Invalid otp token")).toContain("Incorrect 6-digit verification code");
    expect(formatOtpVerifyError("Failed to fetch")).toContain("Network error");
  });
});
