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
