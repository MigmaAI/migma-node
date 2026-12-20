import type { MigmaClient } from '../client';
import type {
  FlowImportBinding, FlowImportCapture, FlowImportDesign, FlowImportDetail, FlowImportDraft,
  FlowImportMapping, FlowImportMatches, FlowImportPage, FlowImportPreparation, FlowImportReport,
  FlowImportReportOptions, FlowImportReportParams, FlowImportRevision, FlowImportTemplateCapture,
  FlowImportTemplates, KlaviyoFlowAccess, KlaviyoFlowPage, ReviewedFlowImport,
} from '../types/flow-imports';

// These routes have no replay-key middleware. Inspect saved state after an uncertain write.
const once = { maxRetries: 0 };

/** Review a Klaviyo source and prepare drafts. Nothing here turns a flow on or changes Klaviyo. */
export class FlowImports {
  constructor(private readonly client: MigmaClient) {}

  list(projectId: string, cursor?: string) {
    return this.client.get<FlowImportPage>('/flow-imports', { projectId, cursor });
  }

  listKlaviyoFlows(projectId: string, cursor?: string) {
    return this.client.get<KlaviyoFlowPage>(`/flow-imports/sources/klaviyo`, { projectId, cursor });
  }

  /** Explicit provider access check. Do not poll it. */
  checkKlaviyoAccess(projectId: string) {
    return this.client.get<KlaviyoFlowAccess>(`/flow-imports/sources/klaviyo/readiness`, { projectId });
  }

  capture(input: FlowImportCapture) {
    return this.client.post<FlowImportDetail>('/flow-imports', input, once);
  }

  get(projectId: string, id: string) {
    return this.client.get<FlowImportDetail>(`/flow-imports/${encodeURIComponent(id)}`, { projectId });
  }

  /** Open the same inactive migration canvas for the exact reviewed source. */
  createDraft(id: string, input: ReviewedFlowImport) {
    return this.client.post<FlowImportDraft>(`/flow-imports/${encodeURIComponent(id)}/draft`, input, once);
  }

  /** Return unresolved issues or prepare a separate native draft for human review. */
  prepare(id: string, input: FlowImportRevision) {
    return this.client.post<FlowImportPreparation>(`/flow-imports/${encodeURIComponent(id)}/prepare`, input, once);
  }

  listTemplates(projectId: string, id: string) {
    return this.client.get<FlowImportTemplates>(`/flow-imports/${encodeURIComponent(id)}/templates`, { projectId });
  }

  captureTemplates(id: string, input: ReviewedFlowImport) {
    return this.client.post<FlowImportTemplateCapture>(`/flow-imports/${encodeURIComponent(id)}/templates`, input, once);
  }

  uploadTemplate(id: string, input: ReviewedFlowImport & { sourceJson: string }) {
    return this.client.post<FlowImportTemplateCapture>(`/flow-imports/${encodeURIComponent(id)}/templates/upload`, input, once);
  }

  getDesign(projectId: string, id: string, actionId: string) {
    return this.client.get<FlowImportDesign>(`/flow-imports/${encodeURIComponent(id)}/actions/${encodeURIComponent(actionId)}/design`, { projectId });
  }

  /** Saved provider history, scoped to source send dates. Null if none has been captured. */
  getReport(projectId: string, id: string) {
    return this.client.get<FlowImportReport | null>(`/flow-imports/${encodeURIComponent(id)}/reports`, { projectId });
  }

  listReportOptions(projectId: string, id: string, cursor?: string) {
    return this.client.get<FlowImportReportOptions>(`/flow-imports/${encodeURIComponent(id)}/reports/options`, { projectId, cursor });
  }

  /** Check complete, canContinue and nextRequestAt before requesting another page. */
  captureReport(id: string, input: FlowImportReportParams) {
    return this.client.post<FlowImportReport>(`/flow-imports/${encodeURIComponent(id)}/reports`, input, once);
  }

  getMapping(projectId: string, id: string) {
    return this.client.get<FlowImportMapping>(`/flow-imports/${encodeURIComponent(id)}/mapping`, { projectId });
  }

  updateMapping(id: string, input: FlowImportRevision & { binding: FlowImportBinding }) {
    return this.client.patch<FlowImportMapping>(`/flow-imports/${encodeURIComponent(id)}/mapping`, input, once);
  }

  /** Saves verified matches beside the source. Review unresolved items before preparing a draft. */
  autoMap(id: string, input: FlowImportRevision) {
    return this.client.post<FlowImportMatches>(`/flow-imports/${encodeURIComponent(id)}/auto-map`, input, once);
  }
}
