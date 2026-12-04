/**
 * Generate a high-entropy random password for passwordless Supabase auth.signUp()
 * registration. Users authenticate exclusively with 6-digit email OTPs and never
 * create or enter passwords.
 */
export function generateEphemeralSignupPassword(): string {
  const bytes = new Uint8Array(24);
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    throw new Error("Secure random generator is unavailable in this browser.");
  }

  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*";
  let token = "";
  for (let i = 0; i < bytes.length; i += 1) {
    token += chars[bytes[i] % chars.length];
  }
  return `${token}Aa1!`;
}

export function formatOtpRequestError(
  rawMessage: string,
  mode: "login" | "signup",
  email: string
): string {
  const msg = rawMessage.toLowerCase();

  if (msg.includes("failed to fetch") || msg.includes("network")) {
    return "Network error while contacting authentication service. Please check your connection and try again.";
  }

  if (
    mode === "login" &&
    (msg.includes("signups not allowed") || msg.includes("user not found"))
  ) {
    return `No STAYWISE account found for ${email}. Use "Create a business workspace" to register first.`;
  }

  if (
    mode === "signup" &&
    (msg.includes("already registered") ||
      msg.includes("already exists") ||
      msg.includes("user_already_exists"))
  ) {
    return `An account with ${email} already exists. Please sign in to receive a 6-digit login code.`;
  }

  if (
    msg.includes("rate limit") ||
    msg.includes("over_email_send_rate_limit") ||
    msg.includes("for security purposes") ||
    msg.includes("too many requests")
  ) {
    return "Please wait a moment before requesting another 6-digit verification code.";
  }

  return rawMessage || "Unable to send verification code. Please try again.";
}

export function formatOtpVerifyError(rawMessage: string): string {
  const msg = rawMessage.toLowerCase();

  if (msg.includes("failed to fetch") || msg.includes("network")) {
    return "Network error while verifying your 6-digit code. Please try again.";
  }

  if (msg.includes("expired") || msg.includes("otp_expired")) {
    return 'This 6-digit verification code has expired. Click "Resend 6-digit code" to request a new one.';
  }

  if (
    msg.includes("invalid") ||
    msg.includes("token") ||
    msg.includes("otp")
  ) {
    return "Incorrect 6-digit verification code. Check your email and try again, or request a new code.";
  }

  return rawMessage || "Verification failed. Please request a new 6-digit code.";
}
