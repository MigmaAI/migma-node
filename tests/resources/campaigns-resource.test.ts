import { afterEach, describe, expect, it, vi } from 'vitest';
import { Migma } from '../../src/migma';

describe('client.campaigns.schedule', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends local-time delivery with the schedule', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({
      success: true,
      data: { id: 'cmp_1', status: 'scheduled', localTimeDelivery: true },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new Migma('mgm_test', { baseUrl: 'https://api.test.local/v1', maxRetries: 0, retryDelay: 0 });

    const { data } = await client.campaigns.schedule('cmp_1', {
      scheduledAt: '2026-07-01T07:00:00Z',
      scheduledTimezone: 'Europe/Rome',
      localTimeDelivery: true,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.test.local/v1/campaigns/cmp_1/schedule');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({
      scheduledAt: '2026-07-01T07:00:00Z',
      scheduledTimezone: 'Europe/Rome',
      localTimeDelivery: true,
    });
    expect(data?.localTimeDelivery).toBe(true);
  });

  it('sends what to do where the local time has already passed', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({
      success: true,
      data: { id: 'cmp_1', status: 'scheduled', localTimeDelivery: true, localTimePassed: 'next_day' },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new Migma('mgm_test', { baseUrl: 'https://api.test.local/v1', maxRetries: 0, retryDelay: 0 });
    const body = {
      scheduledAt: '2026-07-01T07:00:00Z',
      scheduledTimezone: 'Europe/Rome',
      localTimeDelivery: true,
      localTimePassed: 'next_day' as const,
    };

    const { data } = await client.campaigns.schedule('cmp_1', body);

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toStrictEqual(body);
    expect(data?.localTimePassed).toBe('next_day');
  });

  it.each([
    ['sends false to turn local time off', { localTimeDelivery: false }],
    ['leaves local time out to keep the current setting', {}],
  ])('%s', async (_name, localTime) => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({
      success: true,
      data: { id: 'cmp_1', status: 'scheduled' },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new Migma('mgm_test', { baseUrl: 'https://api.test.local/v1', maxRetries: 0, retryDelay: 0 });
    const schedule = { scheduledAt: '2026-07-01T07:00:00Z', scheduledTimezone: 'Europe/Rome' };

    await client.campaigns.schedule('cmp_1', { ...schedule, ...localTime });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toStrictEqual({ ...schedule, ...localTime });
  });
});

describe('client.campaigns.logs', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the inbox provider and status filters', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({
      success: true,
      data: { emails: [], nextCursor: null, hasMore: false },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new Migma('mgm_test', { baseUrl: 'https://api.test.local/v1', maxRetries: 0, retryDelay: 0 });

    const { data } = await client.campaigns.logs('cmp_1', { provider: 'gmail', status: 'retrying', limit: 50 });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sent = new URL(url);
    expect(sent.pathname).toBe('/v1/campaigns/cmp_1/logs');
    expect(Object.fromEntries(sent.searchParams)).toStrictEqual({ provider: 'gmail', status: 'retrying', limit: '50' });
    expect(init.method).toBe('GET');
    expect(data?.hasMore).toBe(false);
  });

  it('returns the refusal for a campaign that cannot be filtered by inbox', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({
      success: false,
      error: 'This campaign\'s recipients cannot be filtered by inbox or retrying.',
      code: 'RECIPIENT_FILTER_UNAVAILABLE',
    }), { status: 400, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new Migma('mgm_test', { baseUrl: 'https://api.test.local/v1', maxRetries: 0, retryDelay: 0 });

    const { data, error } = await client.campaigns.logs('cmp_1', { provider: 'outlook' });

    expect(data).toBeNull();
    expect(error?.statusCode).toBe(400);
    expect(error?.message).toBe('This campaign\'s recipients cannot be filtered by inbox or retrying.');
  });
});

describe('client.campaigns.stats', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps complaints null when they cannot be counted', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({
      success: true,
      data: { totalSent: 10, totalDelivered: 9, bounces: 1, complaints: null },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new Migma('mgm_test', { baseUrl: 'https://api.test.local/v1', maxRetries: 0, retryDelay: 0 });

    const { data } = await client.campaigns.stats('cmp_1');

    expect(data?.complaints).toBeNull();
  });
});
