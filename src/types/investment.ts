export interface InvestmentContribution {
  id: string;
  month: string;
  amount: number;
  contributedAt: string;
  type: string;
  product: string;
}

export interface InvestmentProjection {
  month: string;
  contribution: number;
  cumulativeContribution: number;
  estimatedValue: number;
}

export interface Investment {
  startMonth: string;
  monthlyContribution: number;
  estimatedAnnualReturn: number;
  /** Projection length in months (defaults to 12). */
  horizonMonths?: number;
  /** Optional starting capital included at the start of the projection. */
  initialPortfolio?: number;
  /** Optional platform or custodian label (e.g. "Bibit", "Permata RDN"). */
  custodian?: string;
  contributions: InvestmentContribution[];
  summary: {
    totalContributed: number;
    estimatedValue: number;
    estimatedReturn: number;
    returnRate: number;
  };
  projections: InvestmentProjection[];
}

export interface InvestmentConfigOptions {
  startMonth?: string;
  horizonMonths?: number;
  initialPortfolio?: number;
  custodian?: string;
}

export interface InvestmentStore {
  investment: Investment | null;
  setInvestment: (investment: Investment) => void;
  updateConfig: (
    monthlyContribution: number,
    annualReturn: number,
    options?: InvestmentConfigOptions,
  ) => Promise<void>;
  addContribution: (contribution: InvestmentContribution) => Promise<void>;
  deleteContribution: (id: string) => Promise<void>;
  updateProjections: () => void;
}
