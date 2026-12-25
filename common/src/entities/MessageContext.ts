/**
 * What a registration message template can print: every value already
 * rendered for the reader (texts translated, dates formatted, countries named).
 * The backend builds it and the editor's variable picker offers its paths.
 */
export interface RegistrationMessageContext {
  event: {
    name: string;
    organizer: string | null;
    contactEmail: string | null;
    /** The participating countries' names, comma-separated. */
    countries: string;
    startAt: string;
    endAt: string;
    minAge: number;
    maxAge: number;
    maxParticipants: number | null;
    location: string | null;
    // Kept for templates saved before 1.1; the picker offers the
    // registration's own price instead.
    price: number;
    priceWithCurrency: string;
  };
  registration: {
    id: string;
    data: Record<string, unknown>;
    computedData: {
      firstName: string | null;
      lastName: string | null;
      dateOfBirth: string | null;
      gender: string | null;
      address: {
        street: string | null;
        city: string | null;
        zipCode: string | null;
        country: string | null;
      };
      role: string | null;
      emails: string[];
      phoneNumbers: string[];
    };
    /** The team's internal fields, sensitive ones left out. */
    customData: Record<string, unknown>;
    /** The fields an edit changed; empty outside the "updated" trigger. */
    changes: string;
    status: 'PENDING' | 'WAITLISTED' | 'ACCEPTED';
    price: number | null;
    priceWithCurrency: string | null;
    reference: string | null;
    locale: string;
    /** The group's country name. */
    group: string | null;
    /**
     * Stored values for conditions to compare (`{{#if (eq … "x")}}`): the same
     * in every language, unlike the labels above. Not offered for printing.
     */
    values: {
      role: string | null;
      /** The group's country code. */
      group: string | null;
      /** The answers as stored, special-category ones cleared. */
      data: Record<string, unknown>;
      /** The internal fields as stored, sensitive ones left out. */
      customData: Record<string, unknown>;
    };
    createdAt: string;
    updatedAt: string;
  };
  /**
   * About paying: what was just received ("payment received"), what is asked
   * for ("payment requested", "payment reminder") and how to pay (those and
   * the confirmations). Empty where a trigger has no such value.
   */
  payment: {
    /** The payment just recorded. */
    amount: number | null;
    amountWithCurrency: string | null;
    paidOn: string | null;
    /** What is still open in total, 0 once paid in full. */
    outstanding: number | null;
    outstandingWithCurrency: string | null;
    /** What this request still asks for: a deposit's part, else `outstanding`. */
    requested: number | null;
    requestedWithCurrency: string | null;
    dueOn: string | null;
    /** 1, 2, … on a reminder. */
    reminderNumber: number | null;
    /** Every way to pay, with amount and reference, as one block. */
    instructions: string;
    /** For organizers who lay the transfer out themselves. */
    bankTransfer: {
      holder: string | null;
      iban: string | null;
      bic: string | null;
    };
  };
}

type Dot<P extends string, K extends string> = P extends '' ? K : `${P}.${K}`;

/**
 * Every printable path of `T`, as a template writes it: arrays by index
 * (`emails.[0]`), open records by any key (`data.${string}`).
 */
export type TemplatePath<
  T,
  P extends string = '',
> = T extends readonly unknown[]
  ? P | `${P}.[${number}]`
  : T extends object
    ? {
        [K in keyof T & string]: TemplatePath<T[K], Dot<P, K>>;
      }[keyof T & string]
    : P;

export type RegistrationMessagePath = TemplatePath<RegistrationMessageContext>;

/** The block helpers a template may use. */
export const TEMPLATE_BLOCK_HELPERS = ['if', 'unless', 'each', 'with'] as const;

/** The comparisons a template may use, as `{{#if (eq role "counselor")}}`. */
export const TEMPLATE_COMPARISONS = ['eq', 'ne', 'gt', 'lt'] as const;
export type TemplateComparison = (typeof TEMPLATE_COMPARISONS)[number];
