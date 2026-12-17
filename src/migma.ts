import { MigmaClient } from './client';
import { Contacts } from './resources/contacts';
import { Tags } from './resources/tags';
import { Segments } from './resources/segments';
import { Topics } from './resources/topics';
import { Sending } from './resources/sending';
import { Projects } from './resources/projects';
import { Emails } from './resources/emails';
import { Validation } from './resources/validation';
import { Previews } from './resources/previews';
import { Export } from './resources/export';
import { Domains } from './resources/domains';
import { DomainPurchases } from './resources/domain-purchases';
import { Billing } from './resources/billing';
import { Webhooks } from './resources/webhooks';
import { KnowledgeBase } from './resources/knowledge-base';
import { Images } from './resources/images';
import { Campaigns } from './resources/campaigns';
import { Metrics } from './resources/metrics';
import { Automations } from './resources/automations';
import { FlowImports } from './resources/flow-imports';
import { Events } from './resources/events';
import { Workspaces } from './resources/workspaces';
import { Forms } from './resources/forms';
import { Goals } from './resources/goals';
import { LandingPages } from './resources/landing-pages';

export interface MigmaConfig {
  /** API base URL. Default: 'https://api.migma.ai/v1' */
  baseUrl?: string;
  /** Max retries on 5xx/429 errors. Default: 2 */
  maxRetries?: number;
  /** Base delay between retries in ms. Default: 1000 */
  retryDelay?: number;
  /**
   * Names the AI agent behind these calls, sent as `X-Agent-Id`: `ai:<slug>`,
   * such as `ai:claude-code`. For one process serving several agents. Default:
   * `MIGMA_AGENT_ID`, then the detected host.
   */
  agentId?: string;
}

export class Migma {
  private readonly client: MigmaClient;

  /** Share this client's authentication, agent identity and retry policy with integrations. */
  get transport(): MigmaClient {
    return this.client;
  }

  readonly contacts: Contacts;
  readonly tags: Tags;
  readonly segments: Segments;
  readonly topics: Topics;
  readonly sending: Sending;
  readonly projects: Projects;
  readonly emails: Emails;
  readonly validation: Validation;
  readonly previews: Previews;
  readonly export: Export;
  readonly domains: Domains;
  readonly domainPurchases: DomainPurchases;
  readonly billing: Billing;
  readonly webhooks: Webhooks;
  readonly knowledgeBase: KnowledgeBase;
  readonly images: Images;
  readonly campaigns: Campaigns;
  readonly metrics: Metrics;
  readonly automations: Automations;
  readonly flowImports: FlowImports;
  readonly events: Events;
  readonly workspaces: Workspaces;
  readonly forms: Forms;
  readonly goals: Goals;
  readonly landingPages: LandingPages;

  constructor(apiKey: string, config?: MigmaConfig) {
    if (!apiKey) {
      throw new Error(
        'Missing API key. Pass it to the constructor: `new Migma("your-api-key")`'
      );
    }

    this.client = new MigmaClient(apiKey, {
      baseUrl: config?.baseUrl ?? 'https://api.migma.ai/v1',
      maxRetries: config?.maxRetries ?? 2,
      retryDelay: config?.retryDelay ?? 1000,
      agentId: config?.agentId,
    });

    this.contacts = new Contacts(this.client);
    this.tags = new Tags(this.client);
    this.segments = new Segments(this.client);
    this.topics = new Topics(this.client);
    this.sending = new Sending(this.client);
    this.projects = new Projects(this.client);
    this.emails = new Emails(this.client);
    this.validation = new Validation(this.client);
    this.previews = new Previews(this.client);
    this.export = new Export(this.client);
    this.domains = new Domains(this.client);
    this.domainPurchases = new DomainPurchases(this.client);
    this.billing = new Billing(this.client);
    this.webhooks = new Webhooks(this.client);
    this.knowledgeBase = new KnowledgeBase(this.client);
    this.images = new Images(this.client);
    this.campaigns = new Campaigns(this.client);
    this.metrics = new Metrics(this.client);
    this.automations = new Automations(this.client);
    this.flowImports = new FlowImports(this.client);
    this.events = new Events(this.client);
    this.workspaces = new Workspaces(this.client);
    this.forms = new Forms(this.client);
    this.goals = new Goals(this.client);
    this.landingPages = new LandingPages(this.client);
  }
}
