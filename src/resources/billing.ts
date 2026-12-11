import type { MigmaClient } from '../client';
import type { MigmaResult } from '../types/common';
import type { CreditStatus, UpgradeLink, UpgradeLinkParams } from '../types/billing';

export class Billing {
  constructor(private readonly client: MigmaClient) {}

  /** Plan and remaining credits for the API key owner. */
  async credits(): Promise<MigmaResult<CreditStatus>> {
    return this.client.get<CreditStatus>('/billing/credits');
  }

  /**
   * A link the account owner opens in a browser: the pricing page, opened on
   * the plan asked for, or with no plan the existing customer's billing portal.
   * It never changes a subscription or charges a card, and the URL alone does
   * not confirm payment.
   */
  async upgradeLink(params: UpgradeLinkParams = {}): Promise<MigmaResult<UpgradeLink>> {
    return this.client.post<UpgradeLink>('/billing/upgrade-link', params as unknown as Record<string, unknown>);
  }
}
