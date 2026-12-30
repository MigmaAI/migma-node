import type { CreateContactParams } from './contacts';

export type CustomEventInput = {
  /** Custom names only. Native Migma and connector signals are reserved. */
  name: string;
  /** Defaults to api. The origins migma, connector, website, shopify and stripe are reserved. */
  origin?: string;
  eventVersion?: string;
  /** When supplied together, both identifiers must match the same contact. */
  identifiers: ({ email: string; subscriberId?: string } | { subscriberId: string; email?: string }) & {
    externalCustomerId?: string;
    externalCheckoutId?: string;
    externalOrderId?: string;
  };
  profile?: Pick<CreateContactParams, 'firstName' | 'lastName' | 'phone' | 'country' | 'language' | 'customFields'>;
  /** Event facts, up to 16 KiB, 50 top-level keys and four levels deep. */
  properties?: Record<string, unknown>;
  /** ISO 8601 event time. Defaults to receipt time. */
  occurredAt?: string;
  /** Live events can trigger flows. Use backfill for historical activity. */
  mode?: 'live' | 'backfill';
  /** Stable key for this occurrence within a project, up to 200 characters. */
  dedupeKey?: string;
};

export type TrackEventParams = CustomEventInput & { projectId: string };

export type TrackEventBatchParams = {
  projectId: string;
  /** 1–500 rows. Keep combined properties within 1 MiB. */
  events: readonly CustomEventInput[];
};

type EventReceipt = { eventId: string; dedupeKey: string };
type BatchReceipt = EventReceipt & { index: number };

/** A stored result reports duplicates with stored: false. Accepted events are still processing. */
export type TrackEventResult = EventReceipt & ({ stored: boolean } | { accepted: true });

/** Both paths report original row indexes. Only direct storage reports duplicates. */
export type TrackEventBatchResult = {
  accepted: number;
  invalid: Array<{ index: number; error: string }>;
} & (
  | { duplicates: number; results: Array<BatchReceipt & { stored: boolean }> }
  | { results: BatchReceipt[] }
);
