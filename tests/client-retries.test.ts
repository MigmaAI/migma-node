import { afterEach, describe, expect, it, vi } from 'vitest';
import { Migma } from '../src/migma';

function json(status: number, body: unknown, headers?: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers });
}

function client(maxRetries = 2) {
  return new Migma('mgm_test', { baseUrl: 'https://api.test.local/v1', maxRetries, retryDelay: 0 });
}

describe('retries on list methods that return a count', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('retries a 503 and returns the data and count once it succeeds', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(503, { success: false, error: 'busy' }))
      .mockResolvedValueOnce(json(200, { success: true, data: [{ id: 'c1' }], count: 1 }));
    vi.stubGlobal('fetch', fetchMock);

    const { data, error } = await client().contacts.list({ projectId: 'p1' });

    expect(error).toBeNull();
    expect(data).toEqual({ data: [{ id: 'c1' }], count: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries a 429', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(429, { success: false, error: 'slow down' }, { 'Retry-After': '0' }))
      .mockResolvedValueOnce(json(200, { success: true, data: [], count: 0 }));
    vi.stubGlobal('fetch', fetchMock);

    const { data, error } = await client().tags.list({ projectId: 'p1' });

    expect(error).toBeNull();
    expect(data).toEqual({ data: [], count: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries a network error', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(json(200, { success: true, data: [], count: 0 }));
    vi.stubGlobal('fetch', fetchMock);

    const { error } = await client().segments.list('p1');

    expect(error).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('gives up after maxRetries and returns the last error', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => json(503, { success: false, error: 'busy' }));
    vi.stubGlobal('fetch', fetchMock);

    const { data, error } = await client(2).topics.list({ projectId: 'p1' });

    expect(data).toBeNull();
    expect(error?.statusCode).toBe(503);
    expect(error?.message).toBe('busy');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('does not retry a 400', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(400, { success: false, error: 'bad projectId' }));
    vi.stubGlobal('fetch', fetchMock);

    const { error } = await client().contacts.list({ projectId: 'p1' });

    expect(error?.statusCode).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
