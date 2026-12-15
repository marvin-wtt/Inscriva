export interface TotpData {
  secret: string;
  url: string;
}

export interface TotpEnableData {
  otp: string;
}

export interface TotpRecoveryCodesData {
  codes: string[];
}
