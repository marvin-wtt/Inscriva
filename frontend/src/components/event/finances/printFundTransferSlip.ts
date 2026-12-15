import { openPrintIframe } from '@/utils/printIframe';

/** A transfer between funds as printed: everything already formatted. */
export interface PrintFundTransferSlipPayload {
  locale: string;
  label: string;
  eventName: string;
  /** When it was recorded, formatted. */
  createdOn: string;
  createdByName: string | null;
  fromFund: string;
  toFund: string;
  amount: string;
  /** Formatted; `null` while a bank transfer is still to be made. */
  transferredOn: string | null;
  note: string | null;
  /** Between two accounts: what to type into online banking. */
  bank: {
    /** `null` while the receiving account's details are unknown. */
    recipient: { holder: string; iban: string; bic: string | null } | null;
    reference: string;
  } | null;
}

/**
 * A one-page slip for a transfer between funds. Cash gets lines for both
 * sides to sign; a bank transfer the receiving account and reference.
 */
export function printFundTransferSlip(
  payload: PrintFundTransferSlipPayload,
  onError: (error: string) => void,
): void {
  // A4 portrait at 96 dpi with 12mm margins.
  openPrintIframe('/print/fund-transfer', {
    messagePrefix: 'PRINT_TRANSFER',
    payload,
    widthPx: 703,
    heightPx: 1032,
    onError,
  });
}
