import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Migma } from '../src/migma';
import { VERSION } from '../src/version';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };

describe('SDK version', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('matches package.json', () => {
    expect(VERSION).toBe(pkg.version);
  });

  it('is sent in the User-Agent header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: [] }), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new Migma('mgm_test', { baseUrl: 'https://api.test.local/v1', maxRetries: 0 });
    await client.projects.list();

    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
    expect(headers['User-Agent']).toBe(`migma-node/${pkg.version}`);
  });
});
