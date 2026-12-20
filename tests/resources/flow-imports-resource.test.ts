import { afterEach, describe, expect, it, vi } from 'vitest';
import { Migma } from '../../src';

const baseUrl = 'https://example.test/v1';
const imports = new Migma('test', { baseUrl, retryDelay: 0 }).flowImports;
const projectId = 'c'.repeat(24);
const id = 'a'.repeat(64);
const reviewed = { projectId, sourceHash: 'b'.repeat(64) };
const revision = { ...reviewed, revision: 0 };
const sourceJson = '{"data":{}}';
const cursor = 'a+b=c';
const params = `?projectId=${projectId}`;
const page = `${params}&cursor=a%2Bb%3Dc`;
const root = `${baseUrl}/flow-imports`;

afterEach(() => vi.unstubAllGlobals());

describe('Klaviyo flow imports', () => {
  it('scopes every read to its brand and keeps cursors opaque and missing reports null', async () => {
    const fetch = vi.fn(async () => Response.json({ success: true, data: null }));
    vi.stubGlobal('fetch', fetch);

    await imports.list(projectId, cursor);
    await imports.listKlaviyoFlows(projectId, cursor);
    await imports.checkKlaviyoAccess(projectId);
    await imports.get(projectId, id);
    await imports.listTemplates(projectId, id);
    await imports.getDesign(projectId, id, 'email/a?#');
    expect(await imports.getReport(projectId, id)).toEqual({ data: null, error: null });
    await imports.listReportOptions(projectId, id, cursor);
    await imports.getMapping(projectId, id);

    const paths = [page, '/sources/klaviyo' + page, '/sources/klaviyo/readiness' + params,
      `/${id}${params}`, `/${id}/templates${params}`, `/${id}/actions/email%2Fa%3F%23/design${params}`,
      `/${id}/reports${params}`, `/${id}/reports/options${page}`, `/${id}/mapping${params}`];
    expect(fetch.mock.calls).toEqual(paths.map(path => [root + path, expect.objectContaining({ method: 'GET' })]));
  });

  it('pins the exact source hash and mapping revision, preserving failure and review details', async () => {
    const fetch = vi.fn().mockImplementation(async () => Response.json({ success: true, data: { ready: false, issues: [{ code: 'trigger.mapping' }] } }));
    vi.stubGlobal('fetch', fetch);
    const connection = { projectId, acquisition: 'connection' as const, flowId: 'flow-1' };
    const upload = { projectId, acquisition: 'upload' as const, sourceJson };
    const template = { ...reviewed, sourceJson };
    const report = { ...reviewed, metricId: 'orders', period: { startDate: '2026-01-01', endDate: '2026-01-31' }, refresh: false };
    const mapping = { ...revision, binding: { type: 'metric' as const, sourceId: 'started', eventName: 'checkout_started', origin: 'shopify' } };

    await imports.capture(connection);
    await imports.capture(upload);
    await imports.createDraft(id, reviewed);
    expect((await imports.prepare(id, revision)).data).toEqual({ ready: false, issues: [{ code: 'trigger.mapping' }] });
    await imports.captureTemplates(id, reviewed);
    await imports.uploadTemplate(id, template);
    await imports.captureReport(id, report);
    await imports.updateMapping(id, mapping);
    await imports.autoMap(id, revision);

    expect(fetch.mock.calls.map(([url, init]) => [init.method, url, JSON.parse(init.body)])).toEqual([
      ['POST', root, connection], ['POST', root, upload],
      ['POST', `${root}/${id}/draft`, reviewed], ['POST', `${root}/${id}/prepare`, revision],
      ['POST', `${root}/${id}/templates`, reviewed], ['POST', `${root}/${id}/templates/upload`, template],
      ['POST', `${root}/${id}/reports`, report], ['PATCH', `${root}/${id}/mapping`, mapping],
      ['POST', `${root}/${id}/auto-map`, revision],
    ]);
  });

  it('does not retry uncertain writes or automatically replace a stale hash', async () => {
    const fetch = vi.fn()
      .mockRejectedValueOnce(new Error('Lost response'))
      .mockResolvedValueOnce(Response.json({ success: false, code: 'FLOW_IMPORT_SOURCE_CHANGED', error: 'Review first' }, { status: 409 }));
    vi.stubGlobal('fetch', fetch);
    expect((await imports.capture({ projectId, acquisition: 'connection', flowId: 'flow-1' })).error?.statusCode).toBe(0);
    expect((await imports.createDraft(id, reviewed)).error?.serverCode).toBe('FLOW_IMPORT_SOURCE_CHANGED');
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
