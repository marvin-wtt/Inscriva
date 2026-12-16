export interface TotpData {
  secret: string;
  url: string;
}

export interface TotpEnableData {
  otp: string;
}

/** Shown once; each signs in once in place of a passkey or the app. */
export interface RecoveryCodesData {
  codes: string[];
}
