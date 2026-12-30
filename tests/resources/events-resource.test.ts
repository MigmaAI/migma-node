import { afterEach, describe, expect, it, vi } from 'vitest';
import { Migma, type TrackEventBatchResult, type TrackEventResult } from '../../src';

const baseUrl = 'https://example.test/v1';
const events = new Migma('test', { baseUrl, retryDelay: 0, maxRetries: 1, agentId: 'ai:example' }).events;
const projectId = 'brand';
const row = { name: 'trial.started', identifiers: { email: 'person@example.com' } };
const receipt = { eventId: 'evt-1', dedupeKey: 'trial-1' };

function mockApi() {
  const fetch = vi.fn<typeof globalThis.fetch>();
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe('custom events', () => {
  it('reuses the caller’s header on a retry and returns the original event ID on replay', async () => {
    const input = { projectId, ...row, profile: { firstName: 'Ada' }, properties: { plan: 'paid' } };
    const data: TrackEventResult = { ...receipt, stored: false };
    const fetch = mockApi().mockRejectedValueOnce(new Error('Lost response'))
      .mockResolvedValueOnce(Response.json({ success: true, data }, { status: 201 }));

    expect(await events.track(input, { idempotencyKey: receipt.dedupeKey })).toEqual({ data, error: null });
    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [url, init] of fetch.mock.calls) {
      expect(url).toBe(baseUrl + '/events');
      expect(init?.method).toBe('POST');
      expect(init?.headers).toMatchObject({
        Authorization: 'Bearer test', 'X-Agent-Id': 'ai:example', 'Idempotency-Key': receipt.dedupeKey,
      });
      expect(JSON.parse(String(init?.body))).toEqual(input);
    }
  });

  it('leaves body keys intact and distinguishes acceptance from storage', async () => {
    const input = { projectId, ...row, dedupeKey: receipt.dedupeKey };
    const data: TrackEventResult = { ...receipt, accepted: true };
    const fetch = mockApi().mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ success: true, data }, { status: 202 }));

    expect(await events.track(input)).toEqual({ data, error: null });
    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [, init] of fetch.mock.calls) {
      expect(init?.headers).not.toHaveProperty('Idempotency-Key');
      expect(JSON.parse(String(init?.body))).toEqual(input);
    }
  });

  it('retries a replayable batch with the same keys, timestamps and order, never a request key', async () => {
    const input = { projectId, events: [
      { ...row, dedupeKey: 'trial-1' },
      { name: 'migma.invalid', identifiers: { subscriberId: 'a'.repeat(24) }, dedupeKey: 'invalid' },
      { ...row, occurredAt: '2026-03-04T10:00:00Z', mode: 'backfill' as const },
    ] };
    const data: TrackEventBatchResult = {
      accepted: 2, duplicates: 1,
      results: [
        { index: 0, ...receipt, stored: false },
        { index: 2, eventId: 'evt-2', dedupeKey: 'auto:derived', stored: true },
      ],
      invalid: [{ index: 1, error: 'Reserved event name' }],
    };
    const fetch = mockApi().mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ success: true, data }, { status: 201 }));
    const sharedOptions = { maxRetries: 1, idempotencyKey: 'must-not-leak' };

    expect(await events.trackBatch(input, sharedOptions)).toEqual({ data, error: null });
    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [url, init] of fetch.mock.calls) {
      expect(url).toBe(baseUrl + '/events/batch');
      expect(init?.method).toBe('POST');
      expect(init?.headers).not.toHaveProperty('Idempotency-Key');
      expect(JSON.parse(String(init?.body))).toEqual(input);
    }
  });

  it('preserves queued batch results without inventing stored flags or duplicate counts', async () => {
    const data: TrackEventBatchResult = { accepted: 1, results: [{ index: 0, ...receipt }], invalid: [] };
    mockApi().mockResolvedValueOnce(Response.json({ success: true, data }, { status: 202 }));
    expect(await events.trackBatch({ projectId, events: [row] })).toEqual({ data, error: null });
  });

  it('does not invent refund keys or retry a request containing a row without a stable identity', async () => {
    const refund = { name: 'order.refunded', identifiers: { ...row.identifiers, externalOrderId: 'order-1' },
      properties: { value: 10 } };
    const input = { projectId, events: [{ ...row, dedupeKey: 'stable' }, refund] };
    const fetch = mockApi().mockRejectedValue(new Error('Lost response'));

    expect((await events.track({ projectId, ...refund })).error?.statusCode).toBe(0);
    expect((await events.trackBatch(input, { maxRetries: 2 })).error?.statusCode).toBe(0);
    expect(fetch.mock.calls.map(([, init]) => JSON.parse(String(init?.body)))).toEqual([{ projectId, ...refund }, input]);
    for (const [, init] of fetch.mock.calls) expect(init?.headers).not.toHaveProperty('Idempotency-Key');
  });

  it('surfaces reserved prefix errors and audience:write denial without retrying', async () => {
    const reserved = "Event names starting with 'migma.', 'migma:', 'automation.' or 'storefront.' are reserved.";
    const fetch = mockApi()
      .mockResolvedValueOnce(Response.json({ success: false, error: reserved }, { status: 400 }))
      .mockResolvedValueOnce(Response.json({ success: false, error: 'Insufficient permissions' }, { status: 403 }));
    const event = { ...row, dedupeKey: 'stable' };
    const rejected = await events.track({ projectId, ...event, name: 'storefront.custom' });
    expect(rejected.error).toMatchObject({ statusCode: 400, message: reserved });
    const denied = await events.trackBatch({ projectId, events: [event] });
    expect(denied.error).toMatchObject({ statusCode: 403, code: 'forbidden', message: 'Insufficient permissions' });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
