export interface CreditStatus {
  currentPlan: string;
  isExpired: boolean;
  planExpiry?: string;
  hasCredits: boolean;
  emailCreditsRemainingToday: number;
  imageCreditsRemainingToday: number;
  monthlyCreditsRemaining: number;
}

/** Plans are sold as Start, Pro and Max. An older plan name opens the plan that replaced it. */
export type UpgradePlan =
  | 'start'
  | 'pro'
  | 'max'
  | 'start_annual'
  | 'pro_annual'
  | 'max_annual'
  /** @deprecated Opens Start. */
  | 'basic'
  /** @deprecated Opens Pro. */
  | 'premium'
  /** @deprecated Opens Max. */
  | 'business'
  /** @deprecated Opens Start, billed yearly. */
  | 'basic_annual'
  /** @deprecated Opens Pro, billed yearly. */
  | 'premium_annual'
  /** @deprecated Opens Max, billed yearly. */
  | 'business_annual';

export interface UpgradeLinkParams {
  /**
   * Plan the pricing page opens on. Omit for an existing customer's billing
   * portal. Asking for a link never changes a subscription or charges a card.
   */
  plan?: UpgradePlan;
}

export interface UpgradeLink {
  /** Pricing page or billing portal URL the account owner opens; not proof of payment. */
  url: string;
  /**
   * pricing is the pricing page, opened on the plan asked for; portal is the
   * billing portal. checkout is no longer returned.
   */
  kind: 'pricing' | 'portal' | 'checkout';
  /** @deprecated No longer returned. */
  sessionId?: string;
  /** @deprecated No longer returned. */
  orderId?: string;
}
