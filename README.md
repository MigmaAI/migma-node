# migma

The official Node.js SDK for the [Migma](https://migma.ai) email platform API.

Generate pixel-perfect, on-brand emails with AI in 30 seconds. Manage contacts, domains, webhooks, and more — all from code.

[![npm version](https://img.shields.io/npm/v/migma.svg)](https://www.npmjs.com/package/migma)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

## Install

```bash
npm install migma
```

## Quick Start

```typescript
import { Migma } from 'migma';

const migma = new Migma('mgma_sk_live_...');

// A project holds your brand info (colors, fonts, logos, tone of voice).
// Import one from your website, or grab the ID of an existing project
// from the Migma dashboard.
const { data: project } = await migma.projects.importAndWait({
  urls: ['https://yourcompany.com'],
});

// Generate an email design with AI — returns the finished HTML directly.
const { data: email } = await migma.emails.generateAndWait({
  projectId: project.projectId,
  prompt: 'Create a welcome email for new subscribers',
});

if (email?.status === 'completed') {
  console.log('Subject:', email.result.subject);
  console.log('HTML:', email.result.html); // primary email HTML
  console.log('Email ID:', email.result.emails[0].emailId);
}
```

> **Prefer async?** Use `migma.emails.generate()` to kick off generation without waiting,
> then set up a [webhook](https://docs.migma.ai/webhooks) to get notified when the design is ready
> via the `email.generation.completed` event — no polling needed.

Get your API key from the [Migma Dashboard](https://migma.ai) under **Settings > API Integration > API Keys**.

### Quick Start with OpenClaw

[OpenClaw](https://openclaw.ai/) (formerly ClawdBot) is an open-source AI agent for WhatsApp, Telegram, and Discord. Pair it with Migma to generate and send professional emails from a single chat command.

```typescript
import { Migma } from 'migma';

const migma = new Migma(process.env.MIGMA_API_KEY);

// 1. Set up an instant sending domain (no DNS needed)
await migma.domains.createManaged({ prefix: 'yourcompany' });

// 2. Generate an on-brand email with AI
const { data: email } = await migma.emails.generateAndWait({
  projectId: process.env.MIGMA_PROJECT_ID, // your brand project
  prompt: 'Create a summer sale email with 30% off everything',
});

if (!email?.result) throw new Error('Email generation failed');

// 3. Send it — emailId works for single emails and series slots
const selectedEmail = email.result.emails[0];
if (!selectedEmail.emailId) throw new Error('No emailId returned');
await migma.sending.send({
  recipientType: 'email',
  recipientEmail: 'sarah@example.com',
  from: 'hello@yourcompany.migma.email',
  fromName: 'Your Company',
  subject: selectedEmail.subject,
  emailId: selectedEmail.emailId,
});

// conversationId also works for single-email conversations.
// For multi-slot emails or series, use result.emails[].emailId.
```

[Full OpenClaw tutorial](https://docs.migma.ai/tutorials/send-emails-from-openclaw)

## Documentation

| Resource | Link |
|----------|------|
| API Reference | [docs.migma.ai/api-reference](https://docs.migma.ai/api-reference/introduction) |
| Quickstart Guide | [docs.migma.ai/quickstart](https://docs.migma.ai/quickstart) |
| Authentication | [docs.migma.ai/authentication](https://docs.migma.ai/authentication) |
| Webhooks Guide | [docs.migma.ai/webhooks](https://docs.migma.ai/webhooks) |
| Platform | [migma.ai](https://migma.ai) |
| Community | [Discord](https://discord.gg/ZB6c2meCUA) |

## Features

- Typed resources for Migma API v1, including contacts, events and automations
- TypeScript-first with complete type definitions
- `{ data, error }` return pattern — methods never throw
- Automatic retries with backoff on eligible requests that return 5xx or 429
- Polling helpers for async operations (email generation, project import, previews)
- Zero runtime dependencies (uses native `fetch`)
- Dual ESM + CommonJS support

## Usage

### Configuration

```typescript
import { Migma } from 'migma';

const migma = new Migma('mgma_sk_live_...', {
  baseUrl: 'https://api.migma.ai/v1', // default
  maxRetries: 2,                           // retries on 5xx/429
  retryDelay: 1000,                        // base delay between retries
  agentId: 'ai:claude-code',               // the AI agent behind these calls (default: MIGMA_AGENT_ID, then detected)
});
```

### Error Handling

Every method returns `{ data, error }` instead of throwing. TypeScript narrows the types automatically:

```typescript
const { data, error } = await migma.contacts.create({
  email: 'john@example.com',
  status: 'subscribed', // only for contacts with marketing consent
  projectId: 'proj_abc123',
});

if (error) {
  console.error(error.statusCode, error.code, error.message);
  // 400 validation_error "Invalid email address"
  return;
}

// TypeScript knows data is non-null here
console.log(data.id, data.email);
```

Error codes: `validation_error` | `not_found` | `unauthorized` | `forbidden` | `rate_limit_exceeded` | `conflict` | `timeout` | `network_error` | `internal_error`

---

### Projects

Import your brand and manage projects.

```typescript
// List all projects
const { data } = await migma.projects.list({ limit: 20 });

// Import a brand from a URL and wait for it to finish
const { data: project } = await migma.projects.importAndWait(
  { urls: ['https://example.com'] },
  {
    interval: 3000,
    onPoll: (status) => console.log(`${status.progress.percentage}%`),
  }
);
// A website you already have a brand for returns that brand: project.isExisting is true.
// Pass allowDuplicate: true to save a second brand for the same website.
```

[Projects API Reference](https://docs.migma.ai/api-reference/projects/list-projects)

### AI Email Generation

Generate emails with AI — fire-and-forget or wait for the result.

```typescript
// Generate and wait for the result
const { data } = await migma.emails.generateAndWait({
  projectId: 'proj_abc123',
  prompt: 'Black Friday promotional email with 30% discount',
  images: [{ source: { type: 'url', url: 'https://example.com/hero.jpg' } }],
  languages: ['en'],
});

if (data?.status === 'completed') {
  console.log('Subject:', data.result.subject);
  console.log('HTML:', data.result.html);
}

// Or fire-and-forget, check status later
const { data: gen } = await migma.emails.generate({
  projectId: 'proj_abc123',
  prompt: 'Weekly newsletter',
});
const { data: status } = await migma.emails.getGenerationStatus(gen.conversationId);
```

[Email Generation API Reference](https://docs.migma.ai/api-reference/email/generate-email-async)

### Contacts

```typescript
// Create
const { data: contact } = await migma.contacts.create({
  email: 'john@example.com',
  firstName: 'John',
  lastName: 'Doe',
  tags: ['newsletter', 'vip'],
  projectId: 'proj_abc123',
});

// List with filters
const { data: contacts } = await migma.contacts.list({
  projectId: 'proj_abc123',
  status: 'subscribed',
  tags: 'newsletter',
  limit: 50,
});

// Bulk import (sync for <=5000 contacts, async for more)
const { data: result } = await migma.contacts.bulkImport({
  subscribers: [
    { email: 'a@example.com', firstName: 'Alice' },
    { email: 'b@example.com', firstName: 'Bob' },
  ],
  projectId: 'proj_abc123',
});

// Batch delete by email (up to 1000; unmatched emails come back in notFound)
const { data: deletion } = await migma.contacts.bulkDeleteByEmail({
  emails: ['a@example.com', 'b@example.com'],
  projectId: 'proj_abc123',
});

// Import contacts from a CSV file (multipart upload, processed in the background).
// `file` accepts a Buffer, Uint8Array, Blob or File. Requires 1.13.0 or later.
import { readFileSync } from 'node:fs';

const { data: job } = await migma.contacts.createImport({
  file: readFileSync('./contacts.csv'),
  projectId: 'proj_abc123',
  columnMap: {
    email: 'Email',
    firstName: 'First Name',
    customFields: { plan: 'Plan' },
  },
  onConflict: 'upsert',
  tags: ['newsletter'],
});

// Check status and counts. Repeat until the status is completed or failed.
const { data: status } = await migma.contacts.getImport(job!.id);
// status.status → 'pending' | 'processing' | 'completed' | 'failed'
// status.counts → { total, created, updated, skipped, failed, non_sendable }

// Safe retries: pass an Idempotency-Key so a retried write never duplicates.
// Same key + same body within 24h replays the original response.
await migma.contacts.create(
  { email: 'jane@example.com', projectId: 'proj_abc123' },
  { idempotencyKey: 'signup-jane@example.com-1779292800' },
);
```

[Contacts API Reference](https://docs.migma.ai/api-reference/contacts/get-contact)

### Custom events

Report [customer activity](https://docs.migma.ai/events) from your server with an `audience:write` key. Tracking can create a contact but never grants marketing consent. Use `mode: 'backfill'` for historical events. The default `live` mode can start active flows.

```typescript
const projectId = 'proj_abc123';
const identifiers = { email: 'casey@example.com' };

const trial = await migma.events.track({
  projectId, name: 'trial.started', identifiers, mode: 'backfill',
  occurredAt: '2026-07-03T12:00:00Z', dedupeKey: 'trial-10432',
});
if (trial.error) throw trial.error;
if ('stored' in trial.data) {
  console.log(trial.data.stored ? 'Stored' : 'Duplicate', trial.data.eventId);
} else {
  console.log('Accepted for processing', trial.data.eventId);
}

const batch = await migma.events.trackBatch({
  projectId,
  events: [
    { name: 'trial.extended', identifiers, mode: 'backfill', occurredAt: '2026-07-10T12:00:00Z', dedupeKey: 'extension-10432' },
    { name: 'trial.ended', identifiers, mode: 'backfill', occurredAt: '2026-07-17T12:00:00Z', dedupeKey: 'end-10432' },
  ],
});
if (batch.error) throw batch.error;
for (const row of batch.data.invalid) console.error(row.index, row.error);
```

- Send `email` or `subscriberId`. Both must identify the same contact if supplied together. Choose a custom event name. Migma reserves native and connector signals, the prefixes `migma.`, `migma:`, `automation.`, `storefront.` and the origins `migma`, `connector`, `website`.
- Give each occurrence a stable `dedupeKey` within the project and reuse it after a timeout. For a single event, `track(input, { idempotencyKey })` overrides the body key. Batches use only per-row keys. Each partial refund needs its own stable key or `properties.adjustmentId`.
- The SDK retries only when every event has a key or explicit `occurredAt`. Without a key, Migma derives identity from the event and its timestamp. Without either, identical events count once per fixed one-hour receipt window.
- Send 1–500 events per batch with at most 1 MiB of combined `properties`. Check `invalid` even on success. A `201` batch reports `duplicates` and per-row `stored` flags. A `202` confirms acceptance for processing, so keep the returned IDs and avoid resubmitting accepted rows.

### Sending Emails

Send to a single recipient, segment, tag, or full audience.

```typescript
// Send a generated email by emailId
await migma.sending.send({
  recipientType: 'email',
  recipientEmail: 'user@example.com',
  from: 'hello@yourdomain.com',
  fromName: 'Your Company',
  subject: 'Welcome!',
  emailId: 'email_abc123',
});

// Single-email conversations can also be sent by conversationId.
await migma.sending.send({
  recipientType: 'email',
  recipientEmail: 'user@example.com',
  from: 'hello@yourdomain.com',
  fromName: 'Your Company',
  subject: 'Welcome!',
  conversationId: 'conv_abc123',
});

// Send to a segment
await migma.sending.send({
  recipientType: 'segment',
  recipientId: 'seg_abc123',
  from: 'hello@yourdomain.com',
  fromName: 'Your Company',
  subject: 'Big Announcement',
  emailId: 'email_abc123',
});

// Single sends are automatically transactional — no flag needed
// Use transactional: true on batch sends to bypass subscription status
await migma.sending.send({
  recipientType: 'tag',
  recipientId: 'tag_active_users',
  from: 'noreply@yourdomain.com',
  fromName: 'Your Company',
  subject: 'Your subscription renews tomorrow',
  emailId: 'email_abc123',
  transactional: true,
});
```

Values in `variables` print exactly as typed, so HTML in a value shows as text. To send HTML you built on a single-recipient send, such as an order's item list or a tracking button, name the variable so it ends in `_html`, or pass it in `htmlVariables`:

```typescript
await migma.sending.send({
  recipientType: 'email',
  recipientEmail: 'user@example.com',
  from: 'orders@yourdomain.com',
  fromName: 'Your Company',
  subject: 'Your order has shipped',
  emailId: 'email_abc123',
  variables: { order_number: '10482', items_html: '<ul><li>Blue mug x 2</li></ul>' },
  htmlVariables: { tracking_button: '<a href="https://yourdomain.com/track/10482">Track your order</a>' },
});
```

A name cannot be in both fields. Escape any text your own users typed before you place it in the HTML.

[Sending API Reference](https://docs.migma.ai/api-reference/sending/send-email)

### Sending Metrics

Read account sending totals, delivery outcomes, and remaining daily and monthly capacity.

```typescript
const { data: metrics } = await migma.metrics.sending({ months: 6 });

console.log(metrics?.period, metrics?.monthly.sent, metrics?.remainingMonth);
console.log(metrics?.today.sent, metrics?.today.remainingToday);

for (const month of metrics?.history ?? []) {
  console.log(month.period, month.sent, month.delivered, month.bounced, month.complained);
}
```

Omit `months` when you only need the current month and today's capacity.

### Generated Series and Editing

Generate a series with `count`, then use each email's `emailId` to fetch, prompt-edit, or send one email.

```typescript
const { data: series } = await migma.emails.generateAndWait({
  projectId: 'proj_abc123',
  prompt: 'Create a three-email onboarding series',
  count: 3,
});

for (const generated of series?.result?.emails ?? []) {
  console.log(generated.slot, generated.emailId, generated.html);
  console.log(generated.screenshotUrl);
}

const { data: email } = await migma.emails.get('email_abc123');
console.log(email?.html);

// Existing synchronous edit. Automatic retries are disabled because an
// ambiguous failure may still have saved changes.
const syncEdit = await migma.emails.edit('email_abc123', {
  prompt: 'Change the CTA from "Start now" to "Start your trial"',
});

if (syncEdit.error) {
  // Fetch and inspect the stored email before manually retrying.
  await migma.emails.get('email_abc123');
}

// Queued edit. The SDK creates an idempotency key and reuses it across its
// HTTP retries. Supply one explicitly to reuse it across caller-level retries.
const started = await migma.emails.startEdit(
  'email_abc123',
  {
    prompt: 'Use a shorter headline',
    label: 'Short headline',
  },
  { idempotencyKey: 'edit-email_abc123-short-headline' },
);
if (started.error) throw started.error;

const polled = await migma.emails.getEditStatus(
  'email_abc123',
  started.data.editId,
);
if (polled.error) throw polled.error;
const editStatus = polled.data;

if (editStatus.status === 'completed' && editStatus.result) {
  console.log(editStatus.result.html);
}
```

`startEdit(emailId, { prompt, label? }, options?: CallOptions)` returns
`MigmaResult<EmailEditOperation>` after durable queueing. It requires
`email:write` and `email:read`; credits are checked when the worker starts, and
no AI work runs on the request path. Its initial response can already have a
terminal status on an idempotent replay, but does not include `result`. Poll
`getEditStatus(emailId, editId)` according to `pollAfterMs`.

Use the edit-specific status, not conversation generation status: an earlier
conversation turn may already be completed. There is no `editAndWait` helper.
Failed or stalled rewrites are not automatically retried; if a failure reports
`changesMayHaveBeenSaved`, inspect the stored email before starting another
edit. Section and image complexity, provider behavior, and retries affect total
time, so no fixed maximum edit latency is established.

### Campaigns

Create a campaign from a generated email, send or schedule it, then read its
engagement stats and per-recipient logs.

```typescript
// Create from a generated email
const { data: campaign } = await migma.campaigns.create({
  projectId: 'proj_abc123',
  name: 'Spring Launch',
  conversationId: 'conv_abc123',
  emailId: 'email_abc123',
  subject: 'Spring is here',
  from: 'hello@yourdomain.com',
  fromName: 'Your Brand',
  recipientType: 'audience',
  recipientId: 'aud_abc123',
});

// Send now (idempotency key recommended — see below)
await migma.campaigns.send(campaign.id, {
  idempotencyKey: `campaign-send-${campaign.id}`,
});

// Or schedule for later
await migma.campaigns.schedule(
  campaign.id,
  { scheduledAt: '2026-07-01T15:00:00Z', scheduledTimezone: 'America/New_York' },
  { idempotencyKey: `campaign-send-${campaign.id}` },
);

// Or 11:00 in each contact's own time zone (by country), the same clock time as 11:00 New York
await migma.campaigns.schedule(campaign.id, {
  scheduledAt: '2026-07-01T15:00:00Z',
  scheduledTimezone: 'America/New_York',
  localTimeDelivery: true,
  // Where 11:00 has already passed, send right away ('now', the default) or the next day ('next_day')
  localTimePassed: 'next_day',
});

// Aggregated engagement metrics (cached, may be slightly stale)
const { data: stats } = await migma.campaigns.stats(campaign.id);
console.log(stats?.openRate, stats?.clickRate, stats?.lastUpdated);

// Per-recipient logs, cursor-paginated and optionally filtered by status and inbox provider
const { data: logs } = await migma.campaigns.logs(campaign.id, {
  status: 'opened',
  provider: 'gmail', // gmail | outlook | yahoo | apple | other
  limit: 50,
});
for (const row of logs?.emails ?? []) {
  console.log(row.to_email, row.status, row.opened_at);
}
if (logs?.hasMore) {
  await migma.campaigns.logs(campaign.id, { cursor: logs.nextCursor ?? undefined });
}
```

Campaign stats are sourced from the email tracking worker and cached on the
campaign, so they can lag live activity. `botOpens`, `botClicks`, and `mppOpens`
reflect Apple Mail Privacy Protection and bot detection when that data is
available. `complaints` counts people who marked the campaign as spam; it is
absent or `null`, never `0`, when Migma cannot count them. Log rows come straight
from the tracking store, so their field names are `snake_case` (`to_email`,
`opened_at`, `bounce_type`) unlike the rest of the API.

Log `status` takes `sent`, `delivered`, `opened`, `clicked`, `bounced`,
`complained`, `suppressed`, `queued` or `retrying`. `retrying` lists people whose
inbox asked to try again later and who have not received the email yet; their
rows read `sent`. A campaign sent through your own Resend, SendGrid or Mailgun
account before 25 September 2026 cannot be filtered by `provider` or `retrying`:
the call returns a 400 error instead of an unfiltered page.

[Campaigns Guide](https://docs.migma.ai/campaigns/overview)

### Idempotency

[Custom events](#custom-events) use per-event deduplication. For writes that support response replay,
pass an optional trailing `CallOptions` argument carrying an
`idempotencyKey`. The key is sent as the `Idempotency-Key` header (max 100
characters) and is scoped to your API key for 24 hours:

- **Same key + same body** within 24h replays the original response (the server
  marks the replay with an `Idempotent-Replayed: true` header).
- **Same key + different body** returns `409 IDEMPOTENCY_CONFLICT`.
- `429` and `5xx` responses are never cached, so they stay safe to retry — and
  the SDK reuses your key across its own automatic retries, so a retried call
  never duplicates.

For queued email edits, idempotency is scoped to the authenticated API key and
email. The same key with the same prompt and label returns the same
job; a conflicting body returns `409 IDEMPOTENCY_CONFLICT`. Its receipt remains
available for at least 24 hours after terminal completion under normal cleanup.
Keep the same key after an uncertain start. Existing synchronous email edits are
not idempotent.

```typescript
// Sending — key on the recipient + send time
await migma.sending.send(
  {
    recipientType: 'email',
    recipientEmail: 'user@example.com',
    from: 'hello@yourdomain.com',
    fromName: 'Your Brand',
    subject: 'Welcome!',
    emailId: 'email_abc123',
  },
  { idempotencyKey: 'send-email_abc123-user@example.com-now' },
);

// Campaign send — one key per campaign send
await migma.campaigns.send('camp_abc123', {
  idempotencyKey: 'campaign-send-camp_abc123',
});

// Email generation — key on project + the turn/prompt
await migma.emails.generate(
  { projectId: 'proj_abc123', prompt: 'Welcome email' },
  { idempotencyKey: 'email-gen-proj_abc123-welcome' },
);

// Contact add — key on the email
await migma.contacts.create(
  { email: 'jane@example.com', projectId: 'proj_abc123' },
  { idempotencyKey: 'contact-jane@example.com' },
);
```

**Choose a deterministic key** so the same logical operation produces the same
key on every attempt:

- send: `send-<emailId>-<recipientId|to>-<scheduledAt|"now">`
- campaign send: `campaign-send-<campaignId>`
- email generate: `email-gen-<projectId>-<turnOrPromptHash>`
- contact add: `contact-<email>`

**Anti-patterns to avoid:**

- Don't generate the key with `uuid()` or `Date.now()` per call — a fresh key
  every attempt defeats deduplication across retries and process restarts.
- Don't hash the request body to build the key — identical retries you *want*
  deduplicated would each get a different key, and you lose the conflict signal.

### Email Validation

Run preflight checks — compatibility, links, spelling, and deliverability.

```typescript
// Run all checks at once
const { data } = await migma.validation.all({
  html: '<html>...</html>',
  subject: 'My Email',
  options: {
    checkCompatibility: true,
    checkLinks: true,
    checkSpelling: true,
    checkDeliverability: true,
  },
});

console.log('Score:', data.overallScore);
console.log('Spam score:', data.deliverability?.spamScore.score);

// Or run individual checks
const { data: compat } = await migma.validation.compatibility({ html: '...' });
const { data: links } = await migma.validation.links({ html: '...' });
const { data: spam } = await migma.validation.deliverability({ html: '...' });
```

[Validation API Reference](https://docs.migma.ai/api-reference/email-validation/run-all-validation-checks)

### Email Previews

Preview emails across 20+ email clients and devices.

```typescript
const { data } = await migma.previews.createAndWait({
  html: '<html>...</html>',
  subject: 'Test Email',
  devices: ['apple-mail.ios', 'gmail.desktop-webmail'],
});

data.devices.forEach((d) => {
  console.log(`${d.deviceName}: ${d.screenshotUrl}`);
});

// List all supported devices
const { data: devices } = await migma.previews.getSupportedDevices();
```

[Previews API Reference](https://docs.migma.ai/api-reference/email-previews/create-email-preview)

### Export

Export generated emails to HTML, PNG, PDF, or directly to ESP platforms. Exports need a paid plan: on a free plan these methods return a `403` error with `code: 'forbidden'`.

```typescript
const { data: html } = await migma.export.html('conversation_id');
const { data: png } = await migma.export.png('conversation_id');
const { data: pdf } = await migma.export.pdf('conversation_id');
const { data: klaviyo } = await migma.export.klaviyo('conversation_id', 'hybrid');
const { data: mailchimp } = await migma.export.mailchimp('conversation_id');

// Create the template in the brand's connected Klaviyo account, images hosted in Klaviyo.
// Reuse the idempotency key when retrying, so a retry returns the same template.
const { data: template } = await migma.export.pushToKlaviyo(
  'conversation_id',
  { name: 'Spring sale' },
  { idempotencyKey: 'push-spring-sale-1' },
);
console.log(template.editorUrl, template.images.kept);
```

[Export API Reference](https://docs.migma.ai/api-reference/export/list-export-formats)

### Domains

Add custom sending domains or use managed quick-start domains.

```typescript
// Add and verify a custom domain
await migma.domains.create({ domain: 'mail.example.com', region: 'us-east-1' });
await migma.domains.verify('mail.example.com');

// Or use a managed domain (quick start)
const { data: avail } = await migma.domains.checkAvailability('mycompany');
if (avail.available) {
  await migma.domains.createManaged({ prefix: 'mycompany' });
}

// Provision a transactional stream (notify.example.com) to isolate
// transactional reputation from marketing, then publish the returned DNS records
await migma.domains.provisionStream({ rootDomain: 'example.com', stream: 'transactional' });

// Or provision both streams (send. marketing + notify. transactional) in one call
const { data } = await migma.domains.setup({ rootDomain: 'example.com' });
// data.marketing, data.transactional
```

[Domains API Reference](https://docs.migma.ai/api-reference/domains/list-domains)

### Tags, Segments & Topics

```typescript
// Tags
const { data: tag } = await migma.tags.create({
  name: 'VIP Customers',
  color: '#FF5733',
  projectId: 'proj_abc123',
});

// Segments
const { data: segment } = await migma.segments.create({
  name: 'Active US Customers',
  filters: {
    status: 'subscribed',
    fields: [{ key: 'country', mode: 'is', values: ['US'] }],
    activity: [{ action: 'opened', channel: 'email', mode: 'within', unit: 'days', amount: 30 }],
  },
  projectId: 'proj_abc123',
});

const { data: campaignSegment } = await migma.segments.create({
  name: 'Campaign openers',
  filters: {
    activity: [{ action: 'opened', channel: 'email', mode: 'within', unit: 'days', amount: 14, campaignId: 'cmp_123' }],
  },
  projectId: 'proj_abc123',
});

// Topics with subscribe/unsubscribe
const { data: topic } = await migma.topics.create({
  name: 'Weekly Newsletter',
  defaultSubscription: 'opt_out',
  projectId: 'proj_abc123',
});
await migma.topics.subscribe('topic_id', {
  subscriberId: 'sub_id',
  projectId: 'proj_abc123',
});
```

[Tags](https://docs.migma.ai/api-reference/tags/list-tags) | [Segments](https://docs.migma.ai/api-reference/audiences/list-audiences) | [Topics](https://docs.migma.ai/api-reference/topics/list-topics)

### Webhooks

```typescript
const { data: webhook } = await migma.webhooks.create({
  url: 'https://example.com/webhooks',
  events: ['email.generation.completed', 'subscriber.added'],
});

const { data: test } = await migma.webhooks.test(webhook.id);
console.log('Success:', test.success);
```

[Webhooks Guide](https://docs.migma.ai/webhooks)

### Knowledge Base & Images

```typescript
// Add context for AI email generation
await migma.knowledgeBase.add('proj_abc123', {
  title: 'Company FAQ',
  content: 'We are a SaaS company that...',
});

// Manage project images
await migma.images.add('proj_abc123', {
  url: 'https://example.com/hero.jpg',
  description: 'Hero banner',
});

await migma.images.updateLogos('proj_abc123', {
  primary: 'https://example.com/logo.png',
});
```

---

## All Resources

| Resource | Methods | Docs |
|----------|---------|------|
| `migma.contacts` | `create` `list` `get` `update` `remove` `bulkImport` `getBulkImportStatus` `createImport` `getImport` `changeStatus` | [Contacts](https://docs.migma.ai/api-reference/contacts/get-contact) |
| `migma.tags` | `create` `list` `get` `update` `remove` | [Tags](https://docs.migma.ai/api-reference/tags/list-tags) |
| `migma.segments` | `create` `list` `get` `update` `remove` | [Segments](https://docs.migma.ai/api-reference/audiences/list-audiences) |
| `migma.topics` | `create` `list` `get` `update` `remove` `subscribe` `unsubscribe` | [Topics](https://docs.migma.ai/api-reference/topics/list-topics) |
| `migma.sending` | `send` `getBatchStatus` | [Sending](https://docs.migma.ai/api-reference/sending/send-email) |
| `migma.metrics` | `sending` | [API Reference](https://docs.migma.ai/api-reference/introduction) |
| `migma.projects` | `list` `get` `import` `getImportStatus` `retryImport` `fieldCatalog` `importAndWait` | [Projects](https://docs.migma.ai/api-reference/projects/list-projects) |
| `migma.emails` | `generate` `importHtml` `getGenerationStatus` `generateAndWait` `importHtmlAndWait` `sendTest` `get` `edit` `startEdit` `getEditStatus` | [Email Generation](https://docs.migma.ai/api-reference/email/generate-email-async) |
| `migma.campaigns` | `list` `create` `get` `send` `schedule` `cancel` `stats` `logs` `archive` `unarchive` | [Campaigns](https://docs.migma.ai/campaigns/overview) |
| `migma.validation` | `all` `compatibility` `links` `spelling` `deliverability` | [Validation](https://docs.migma.ai/api-reference/email-validation/run-all-validation-checks) |
| `migma.previews` | `create` `get` `getStatus` `getDevice` `getSupportedDevices` `createAndWait` | [Previews](https://docs.migma.ai/api-reference/email-previews/create-email-preview) |
| `migma.export` | `getFormats` `getStatus` `html` `pdf` `png` `klaviyo` `pushToKlaviyo` `mailchimp` `hubspot` | [Export](https://docs.migma.ai/api-reference/export/list-export-formats) |
| `migma.domains` | `create` `list` `get` `verify` `update` `remove` `checkAvailability` `listManaged` `createManaged` `removeManaged` `provisionStream` `setup` | [Domains](https://docs.migma.ai/api-reference/domains/list-domains) |
| `migma.events` | `track` `trackBatch` | [Events](https://docs.migma.ai/events) |
| `migma.webhooks` | `create` `list` `get` `update` `remove` `test` `getDeliveries` `getEvents` `getStats` | [Webhooks](https://docs.migma.ai/webhooks) |
| `migma.knowledgeBase` | `list` `add` `update` `remove` | [API Ref](https://docs.migma.ai/api-reference/introduction) |
| `migma.images` | `add` `update` `remove` `updateLogos` | [API Ref](https://docs.migma.ai/api-reference/introduction) |

## Async Polling Helpers

Three resources support async operations with built-in polling:

```typescript
// All polling methods accept optional config
const options = {
  interval: 2000,      // poll every 2s (default)
  maxAttempts: 150,     // max polls before timeout (default)
  onPoll: (status, attempt) => console.log(`Attempt ${attempt}:`, status),
  signal: abortController.signal,  // cancel polling
};

await migma.emails.generateAndWait(params, options);
await migma.emails.importHtmlAndWait(params, options);
await migma.projects.importAndWait(params, options);
await migma.previews.createAndWait(params, options);
```

## Use Cases

### Send emails from WhatsApp/Telegram via OpenClaw

See [Quick Start with OpenClaw](#quick-start-with-openclaw) above, or read the [full tutorial](https://docs.migma.ai/tutorials/send-emails-from-openclaw).

### Generate + validate + send in one pipeline

```typescript
const { data: email } = await migma.emails.generateAndWait({
  projectId: 'proj_abc123',
  prompt: 'Summer sale — 30% off everything this weekend',
});

const { data: checks } = await migma.validation.all({
  html: email.result.html,
  subject: email.result.subject,
});

if (checks.overallScore > 80) {
  await migma.sending.send({
    recipientType: 'tag',
    recipientId: 'newsletter-subscribers',
    from: 'hello@yourdomain.com',
    fromName: 'Your Brand',
    subject: email.result.subject,
    conversationId: email.conversationId,
  });
}
```

### Pull live data from Shopify, Notion, Stripe via MCP

Migma connects to [26+ tools via MCP](https://docs.migma.ai/integrations/mcp-servers). Generate emails with live product data, content calendars, or revenue metrics.

```typescript
await migma.emails.generateAndWait({
  projectId: 'proj_abc123',
  prompt: 'Product launch email for items tagged "New Arrival" from Shopify',
});
```

### Email preview testing in CI/CD

```typescript
const { data: preview } = await migma.previews.createAndWait({
  html: emailHtml,
  devices: ['apple-mail.ios', 'gmail.desktop-webmail', 'outlook.desktop-windows'],
});

const failed = preview.devices.filter((d) => d.status === 'FAILED');
if (failed.length) throw new Error(`Broken on: ${failed.map((d) => d.deviceName)}`);
```

### One-click export to Klaviyo, Mailchimp, HubSpot

```typescript
const { data } = await migma.export.klaviyo(conversationId, 'hybrid');
console.log('Download:', data.files[0].url);

// Or straight into the brand's connected Klaviyo account
const { data: template } = await migma.export.pushToKlaviyo(conversationId);
console.log('Edit in Klaviyo:', template.editorUrl);
```

---

## Requirements

- Node.js 18 or later (uses native `fetch`)
- [Migma API key](https://migma.ai) (Settings > API Integration)

## Support

- [Documentation](https://docs.migma.ai)
- [Discord Community](https://discord.gg/ZB6c2meCUA)
- [Support](https://migma.ai/support)
- [Email](mailto:support@migma.ai)

## License

MIT


## Automations

`migma.automations` creates an off draft from a plain-language brief or workflow screenshots, checks its setup, and manages its status and contact journeys. Generation is asynchronous; keep the returned `jobId` and poll `generationStatus`. Creation does not activate delivery. After `get(id)` and review, use the returned `definitionHash` to call `activate(id, { confirmed: true, expectedDefinitionHash })` only for an explicit user activation request. Pass the same reviewed hash to `updateTrigger` and `updateWait`; if the API returns `AUTOMATION_GRAPH_CHANGED`, reload and review before retrying. List summaries omit `definitionHash`, and imported migration drafts can omit it until they become a native reviewed flow; do not activate or edit through these methods without an observed hash.

Use `generate`, `generationStatus`, `list`, `get`, `graph`, `capabilities`, `triggerEvents`, `validate`, `simulate`, `activate`, `pause`, `updateTrigger`, `updateWait`, `runs`, `getRun`, `metrics`, and `report`. `list(projectId, { cursor, limit, includeArchived })` returns `nextCursor` for the next page and omits archived flows unless requested. Automation metrics are a view over the same campaign reports; preserve reporting status and do not count both copies of the same campaign. `report(id, { startDate, endDate, timezone })` returns the canvas send-date report for a period.

Write methods send an `Idempotency-Key` and reuse it across automatic retries, so a retried edit replays its first result instead of returning `AUTOMATION_GRAPH_CHANGED` for its own change. Pass `{ idempotencyKey }` to retry an uncertain call later. `runs` and `getRun` return the same run shape as the Migma dashboard, including `failureReason`, `exitReason` and `suppressionReason`; contact email and name need the `audience:read` scope. `getRun` returns the latest 25 steps by default (`historyLimit` up to 100). Entry rules, other flow settings and run cancellation are only available in Migma. See [automation tools and API](https://docs.migma.ai/automations/chat-and-api).

## Forms

`migma.forms` manages signup forms. Visitors submit through the hosted page (`hostedUrl`) or the embed code (`embed.inline` or `embed.popup`), and submissions emit `form.submitted` and `form.confirmed`, which automations can use as triggers with the form's `id` as `formId`.

```typescript
const { data: form } = await migma.forms.create({
  projectId: 'brand-id',
  spec: {
    kind: 'subscribe',
    steps: [{ id: 'signup', headline: 'Join the list', ctaLabel: 'Subscribe',
      fields: [
        { key: 'email', label: 'Email', type: 'email', required: true },
        { key: 'firstName', label: 'First name', type: 'text', required: false, bindsTo: 'firstName' },
      ] }],
    confirmation: { mode: 'message', value: 'Thanks for joining!' },
    styleTokens: {},
  },
  tagIds: ['tag-id'],
});
await migma.forms.publish(form!.id);
```

`create` and `update` change the draft only; `publish` makes it live, within your plan's live form limit. A double opt-in form needs a verified transactional sender before it can be published. `pause` and `delete` return `409 FORM_USED_BY_LANDING_PAGE` while a live landing page shows the form (pause those pages first) and `409 FORM_USED_BY_AUTOMATION` while an enabled automation starts from it (pause that automation or change its trigger first); pausing a draft returns `409 FORM_NOT_LIVE`. `get` includes view, submission and confirmation counters (`null` when reporting is unavailable) and the automations that use the form. `submissions` needs the `campaign:read` and `audience:read` scopes. Write methods send an `Idempotency-Key`, reused across automatic retries.

### Submitting from your own form

If you collect signups in your own UI, submit them from your server with `submit`. It runs the live form's own rules: its fields, tags, attribution and double opt-in, and the same `form.submitted` and `form.confirmed` events.

```typescript
const { data } = await migma.forms.submit(form!.id, {
  email: 'ada@example.com',
  fields: { firstName: 'Ada' },
  attribution: { utmSource: 'launch', referrer: 'https://example.com/pricing' },
  consent: { ip: request.ip, userAgent: request.headers['user-agent'] },
});
// data.state: 'received' | 'confirmation_pending'
```

- Only a live form accepts submissions (`409 FORM_NOT_LIVE` otherwise). Field keys must match the form; unknown keys are rejected.
- It only adds: a new contact is subscribed (or, with double opt-in, emailed a confirmation link), tags are added and submitted fields saved. An existing contact keeps its status, including unsubscribed and bounced contacts, and the result is the same either way. To subscribe someone who is already a contact but not subscribed, use a double opt-in form so they confirm themselves.
- The API answers `201` for a new submission, `200` with `duplicate: true` when the same API key already submitted that email to that form (`submissionId` is a hash of the three), and `202` with `state: 'confirmation_pending'` for double opt-in.
- Each submission records your API key and the time as consent evidence on the `form.submitted` event; new contacts get `signup_source: 'api'` and any `attribution` as `signup_*` custom fields. When your server has the original signup request, pass its `ip` and `userAgent` in `consent`; never substitute the SDK host or an agent's request details.
- Needs the `campaign:write` and `audience:write` scopes. An `Idempotency-Key` is required; the SDK sends one per call and reuses it across retries. Submissions are rate limited per API key (60 per minute) in addition to your account's limit.

## Goals

`migma.goals` turns a goal such as "sell out the winter collection by December 20" into a reviewed plan and then into drafts: segments, a signup form, a landing page, flows and campaign emails. Building never publishes, schedules, sends or turns anything on; each item goes live through its own API after a person reviews it.

```typescript
const { data: goal } = await migma.goals.plan({ projectId: 'brand-id', goal: 'Sell out the winter collection by December 20.' });
// Poll get() until status is planned (or needs_input: answer() the questions).
const { data: plan } = await migma.goals.get(goal!.id);
// Show the plan, estimatedCredits, assumptions and missing facts. Only after the person approves it:
await migma.goals.build(plan!.id, { expectedPlanHash: plan!.planHash! });
```

`plan`, `answer` and `build` run in the background; poll `get`, which also returns where each built item stands (`resources`) and what going live takes (`launch`). `update` and `answer` take the `planVersion` you read, and every plan change gives it a new `planHash`; a stale hash or version returns `409 GOAL_PLAN_CHANGED`. Never read a fresh `planHash` and build with it without showing that plan. `report` returns delivery, attributed revenue (last human email click within 5 days, by send date; not incremental lift), signups and approximate page counts, with `null` for unknown, never zero. Planning and building need the `campaign:write` and `email:write` scopes, and `audience:write` when the plan creates a segment. See [goals API](https://docs.migma.ai/goals-api).

## Landing pages

`migma.landingPages` manages campaign landing pages, served at `https://migma.app/p/<id>` (`hostedUrl`). `generate` designs an on-brand draft from a brief (five email credits once it is made); `create` saves a page you wrote. Both save drafts only.

```typescript
const { data: page } = await migma.landingPages.generate({
  projectId: 'brand-id',
  brief: 'A page for our winter sale: 15% off with code WINTER15 until December 20.',
  links: [{ label: 'Shop the collection', url: 'https://example.com/winter' }],
});
// Returns before the page is made, which usually takes about ten minutes. Read it every 10 seconds or so
// until detail.design is set, or detail.making.state is 'failed' (detail.making.error.message says why).
const { data: detail } = await migma.landingPages.get(page!.id); // design, making, publishChecks, counters
```

Buttons must link to the brand's own domain: a verified custom sending domain (any address under its registrable domain) or the connected Shopify store; Migma addresses never count. Migma adds the logo, photos and fonts from the brand. `update` replaces the whole draft spec of a page you wrote; a page Migma designed can only be renamed, and is changed at `https://migma.ai/landing-pages/<id>`. `publish` needs every `publishChecks` entry to pass and counts toward the plan's live page limit; publish only when the person asks. Once published, a page never returns 404: when paused, deleted or past `endsAt`, visitors see its `ended` state. `versions` lists published versions and `metrics` returns approximate daily views and clicks. Write methods send an `Idempotency-Key`, reused across automatic retries. See [landing pages API](https://docs.migma.ai/landing-pages-api).
