import type { CallOptions, MigmaClient } from '../client';
import type {
  CustomEventInput, TrackEventBatchParams, TrackEventBatchResult, TrackEventParams, TrackEventResult,
} from '../types/events';

// Without a key or event time, the server derives identity from a fixed receipt window.
// Generating a key here would also change how refunds are counted.
function canReplay(row: CustomEventInput): boolean {
  return Boolean(row?.dedupeKey || row?.occurredAt);
}

/** Report custom events with audience:write. Tracking never grants marketing consent. */
export class Events {
  constructor(private readonly client: MigmaClient) {}

  /** An explicit Idempotency-Key takes precedence over dedupeKey for this event. */
  track(input: TrackEventParams, options?: Pick<CallOptions, 'maxRetries'> & { idempotencyKey?: string }) {
    const idempotencyKey = options?.idempotencyKey;
    return this.client.post<TrackEventResult>('/events', input, {
      idempotencyKey,
      maxRetries: idempotencyKey?.trim() || canReplay(input) ? options?.maxRetries : 0,
    });
  }

  /** Only per-row keys are supported. Check invalid even when the request succeeds. */
  trackBatch(input: TrackEventBatchParams, options?: Pick<CallOptions, 'maxRetries'>) {
    const replayable = Array.isArray(input?.events) && input.events.every(canReplay);
    return this.client.post<TrackEventBatchResult>('/events/batch', input, {
      maxRetries: replayable ? options?.maxRetries : 0,
    });
  }
}
