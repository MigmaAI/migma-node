export type CampaignStatus = 'draft' | 'pending_review' | 'scheduled' | 'sending' | 'throttled' | 'ab_testing' | 'sent' | 'failed' | 'cancelled';

/** `now` sends right away; `next_day` sends at the same time the next day. */
export type LocalTimePassed = 'now' | 'next_day';

export interface Campaign {
  id: string;
  projectId: string;
  name: string;
  conversationId: string;
  emailId?: string | null;
  subject: string;
  preheaderText?: string | null;
  from: string;
  fromName: string;
  replyTo?: string | null;
  recipientType: 'audience' | 'tag';
  recipientId: string;
  /** Present when the campaign targets more than one segment or list. */
  recipientIds?: string[];
  topicId?: string | null;
  estimatedRecipients?: number | null;
  providerType: string;
  variables?: Record<string, unknown> | null;
  status: CampaignStatus;
  scheduledAt?: string | null;
  scheduledTimezone?: string | null;
  /** True when the scheduled clock time is used in each contact's own time zone. */
  localTimeDelivery?: boolean;
  /** With local-time delivery: what happens where the scheduled time had already passed when the plan was made. */
  localTimePassed?: LocalTimePassed;
  batchId?: string | null;
  sentAt?: string | null;
  completedAt?: string | null;
  error?: string | null;
  archived?: boolean;
  archivedAt?: string | null;
  triggeredBy?: 'manual' | 'api' | 'automation';
  createdAt: string;
  updatedAt: string;
}

export interface CreateCampaignParams {
  projectId: string;
  name: string;
  conversationId: string;
  /** Generated email ID from result.emails[].emailId. Recommended for series slots. */
  emailId?: string;
  subject?: string;
  preheaderText?: string;
  from: string;
  fromName: string;
  replyTo?: string;
  recipientType: 'audience' | 'tag';
  recipientId: string;
  /** Full list of segment or list IDs of the same type. When set, this is the selection; recipientId is stored as the first id. Unique people receive one email. Max 20. */
  recipientIds?: string[];
  topicId?: string;
  providerType?: 'ses' | 'resend' | 'sendgrid' | 'mailgun' | 'migma';
  /** Values print as typed: HTML or Markdown in a value shows as text. A value used as a link or image destination still takes a complete URL. */
  variables?: Record<string, unknown>;
}

export interface ListCampaignsParams {
  projectId: string;
  status?: CampaignStatus;
  page?: number;
  limit?: number;
  archived?: boolean;
}

export interface ListCampaignsResponse {
  campaigns: Campaign[];
  total: number;
}

export interface ScheduleCampaignParams {
  scheduledAt: string;
  scheduledTimezone?: string;
  /**
   * Send at the clock time of `scheduledAt` in `scheduledTimezone`, in each contact's own time zone (by country).
   * Requires `scheduledTimezone`. Contacts without a country get it at `scheduledAt`. Not available with A/B tests
   * or batch sending. Omit to keep the campaign's current setting; `false` turns it off.
   */
  localTimeDelivery?: boolean;
  /**
   * Only used with `localTimeDelivery`. Where the scheduled time has already passed in a contact's time zone when the
   * plan is made: `now` sends to them right away, `next_day` sends at the same time the next day. Default `now`.
   * Omit to keep the campaign's saved choice.
   */
  localTimePassed?: LocalTimePassed;
}

/**
 * Aggregated engagement metrics for a campaign.
 *
 * Sourced from the email tracking worker and cached on the campaign, so values
 * may be slightly stale. `botOpens`, `botClicks`, and `mppOpens` are present
 * when Apple Mail Privacy Protection / bot detection data is available.
 */
export interface CampaignReportingStatus {
  status: 'live' | 'cached' | 'unavailable';
  source: 'tracking-worker' | 'campaign-cache' | 'unavailable';
  updatedAt?: string;
  reason?: string;
}

export interface CampaignStats {
  totalSent: number;
  totalDelivered: number;
  uniqueOpens: number;
  totalOpens: number;
  uniqueClicks: number;
  totalClicks: number;
  unsubscribes: number;
  bounces: number;
  /** People who marked the campaign as spam. Absent or null when Migma cannot count them for this campaign; never 0 then. */
  complaints?: number | null;
  /** 0-100 */
  openRate: number;
  /** 0-100 */
  clickRate: number;
  /** ISO 8601 timestamp of when these stats were last refreshed. */
  lastUpdated: string;
  reporting?: CampaignReportingStatus;
  conversion?: { conversions: number; revenue?: number; currency: string | null; source: 'connector' | 'api' | 'mixed' };
  botOpens?: number;
  botClicks?: number;
  mppOpens?: number;
}

/**
 * A single per-recipient email log row for a campaign. Returned directly from
 * the tracking worker's D1 `emails` table, so the field names are snake_case
 * (unlike the rest of the API).
 */
export interface CampaignLog {
  id: number;
  tracking_id: string;
  user_id: string;
  domain: string;
  from_email: string;
  to_email: string;
  subscriber_id: string | null;
  subject: string | null;
  /** Delivery status, e.g. 'sent', 'delivered', 'bounced', 'suppressed'. */
  status: string;
  opened_at: string | null;
  clicked_at: string | null;
  open_count: number;
  click_count: number;
  bounce_type: string | null;
  complaint_type: string | null;
  suppression_type: string | null;
  suppression_reason: string | null;
  conversation_id: string | null;
  campaign_id: string | null;
  created_at: string;
}

/**
 * `opened` and `clicked` match anyone who opened or clicked, whatever their delivery status. `retrying` matches people
 * whose inbox asked to try again later and who have not received the email yet; their rows read `sent`. `queued`
 * returns sends not yet handed to the provider, which are left out otherwise.
 */
export type CampaignLogStatus =
  | 'sent'
  | 'delivered'
  | 'opened'
  | 'clicked'
  | 'bounced'
  | 'complained'
  | 'suppressed'
  | 'queued'
  | 'retrying';

/** The recipient's inbox provider, from their address. `other` is every address outside the four named providers. */
export type InboxProvider = 'gmail' | 'outlook' | 'yahoo' | 'apple' | 'other';

/**
 * A campaign sent through your own Resend, SendGrid or Mailgun account before 25 September 2026 cannot be filtered by
 * `provider` or `status: 'retrying'`: the call returns an error with `statusCode` 400 instead of an unfiltered page.
 */
export interface CampaignLogsParams {
  limit?: number;
  cursor?: string;
  status?: CampaignLogStatus;
  /** Only recipients whose address is at this inbox provider. Combines with `status`. */
  provider?: InboxProvider;
}

export interface CampaignLogsResponse {
  emails: CampaignLog[];
  nextCursor: string | null;
  hasMore: boolean;
}
