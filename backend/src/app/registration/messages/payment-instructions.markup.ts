import type { PaymentOption } from '@inscriva/common/entities';
import { formatIban } from '@inscriva/common/utils';
import { escapeHtml } from '#core/mail/templating';

// How the `payment.instructions` block looks in a mail: every way to pay,
// each with the amount and the reference. Which ways there are is worked out
// from the group's fee fund (`#app/paymentRequest/payment-options`).

/** Wording the renderers need, supplied by the caller so this stays i18n-free. */
export interface InstructionLabels {
  bankTransfer: string;
  holder: string;
  iban: string;
  bic: string;
  amount: string;
  reference: string;
  /** The cash line, with amount and reference already filled in. */
  cash: string;
  /** Links to the payment page. */
  payPage: string;
}

export interface InstructionValues {
  options: PaymentOption[];
  /** Formatted, with its currency. */
  amount: string;
  reference: string;
  /** The payment page, where there is one. */
  payUrl: string | null;
}

const TABLE_STYLE = 'border-collapse:collapse;margin:0 0 1em 0;';
const LABEL_STYLE = 'padding:2px 16px 2px 0;vertical-align:top;';
const VALUE_STYLE = 'padding:2px 0;font-weight:bold;';
const PARAGRAPH_STYLE = 'margin:0 0 1em 0;';

function row(label: string, value: string): string {
  return `<tr><td style="${LABEL_STYLE}">${escapeHtml(label)}</td><td style="${VALUE_STYLE}">${escapeHtml(value)}</td></tr>`;
}

/**
 * The block as an email-safe fragment, with inline styles because Gmail is
 * unreliable about head `<style>` blocks. Empty without an option.
 */
export function renderInstructionsHtml(
  values: InstructionValues,
  labels: InstructionLabels,
): string {
  if (values.options.length === 0) {
    return '';
  }
  const options = values.options
    .map((option) => {
      if (option.kind === 'cash') {
        return `<p style="${PARAGRAPH_STYLE}">${escapeHtml(labels.cash)}</p>`;
      }

      const rows = [
        option.holder ? row(labels.holder, option.holder) : '',
        row(labels.iban, formatIban(option.iban)),
        option.bic ? row(labels.bic, option.bic) : '',
        row(labels.amount, values.amount),
        row(labels.reference, values.reference),
      ].join('');

      return `<p style="${PARAGRAPH_STYLE}"><strong>${escapeHtml(labels.bankTransfer)}</strong></p><table class="payment-instructions" role="presentation" style="${TABLE_STYLE}">${rows}</table>`;
    })
    .join('');
  const link = values.payUrl
    ? `<p style="${PARAGRAPH_STYLE}"><a href="${escapeHtml(values.payUrl)}">${escapeHtml(labels.payPage)}</a></p>`
    : '';

  return options + link;
}

/** The same block as one plain line, for contexts that cannot carry markup. */
export function renderInstructionsText(
  values: InstructionValues,
  labels: InstructionLabels,
): string {
  if (values.options.length === 0) {
    return '';
  }
  const options = values.options.map((option) => {
    if (option.kind === 'cash') {
      return labels.cash;
    }

    return [
      labels.bankTransfer,
      option.holder ? `${labels.holder}: ${option.holder}` : null,
      `${labels.iban}: ${formatIban(option.iban)}`,
      option.bic ? `${labels.bic}: ${option.bic}` : null,
      `${labels.amount}: ${values.amount}`,
      `${labels.reference}: ${values.reference}`,
    ]
      .filter(Boolean)
      .join(', ');
  });

  return [
    ...options,
    ...(values.payUrl ? [`${labels.payPage}: ${values.payUrl}`] : []),
  ].join(' / ');
}

/** Puts the block where the template's placeholder landed, like the change list. */
export function insertInstructionsBlock(
  html: string,
  placeholder: string,
  block: string,
): string {
  return html
    .replaceAll(`<p>${placeholder}</p>`, () => block)
    .replaceAll(placeholder, () => block);
}
