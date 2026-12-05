import { create } from "zustand";
import { format } from "date-fns";
import {
  Investment,
  InvestmentConfigOptions,
  InvestmentStore,
  InvestmentContribution,
} from "../types/investment";
import { StorageService } from "../services/storage/storageService";
import { InvestmentCalculator } from "../services/calculations/investmentCalculator";

const DEFAULT_INVESTMENT: Investment = {
  startMonth: format(new Date(), "yyyy-MM"),
  monthlyContribution: 0,
  estimatedAnnualReturn: 0,
  horizonMonths: 12,
  initialPortfolio: 0,
  custodian: "",
  contributions: [],
  summary: {
    totalContributed: 0,
    estimatedValue: 0,
    estimatedReturn: 0,
    returnRate: 0,
  },
  projections: [],
};

const buildSummary = (contributions: InvestmentContribution[], estimatedAnnualReturn: number) => {
  const totalContributed = InvestmentCalculator.getTotalContributed(contributions);
  const estimatedValue = InvestmentCalculator.getEstimatedValue(
    contributions,
    estimatedAnnualReturn,
  );
  return {
    totalContributed,
    estimatedValue,
    estimatedReturn: InvestmentCalculator.getEstimatedReturn(totalContributed, estimatedValue),
    returnRate: InvestmentCalculator.getReturnRate(totalContributed, estimatedValue),
  };
};

export const useInvestmentStore = create<InvestmentStore>((set, get) => {
  // Initialize with stored data or defaults
  const stored = StorageService.get<Investment>("investments");

  return {
    investment: stored || { ...DEFAULT_INVESTMENT },

    setInvestment: (investment: Investment) => {
      StorageService.set("investments", investment);
      set({ investment });
    },

    updateConfig: async (
      monthlyContribution: number,
      annualReturn: number,
      options?: InvestmentConfigOptions,
    ) => {
      const current = get().investment;
      if (!current) return;

      const startMonth = options?.startMonth ?? current.startMonth;
      const horizonMonths = options?.horizonMonths ?? current.horizonMonths ?? 12;
      const initialPortfolio = options?.initialPortfolio ?? current.initialPortfolio ?? 0;
      const custodian = options?.custodian !== undefined ? options.custodian : current.custodian;

      const updated: Investment = {
        ...current,
        startMonth,
        monthlyContribution,
        estimatedAnnualReturn: annualReturn,
        horizonMonths,
        initialPortfolio,
        custodian,
      };

      updated.projections = InvestmentCalculator.calculateProjections(
        updated.startMonth,
        updated.monthlyContribution,
        updated.estimatedAnnualReturn,
        horizonMonths,
        initialPortfolio,
      );

      set({ investment: updated });
      await StorageService.set("investments", updated);
    },

    addContribution: async (contribution: InvestmentContribution) => {
      const current = get().investment;
      if (!current) return;

      const updatedContributions = [...current.contributions, contribution];
      const updated: Investment = {
        ...current,
        contributions: updatedContributions,
        summary: buildSummary(updatedContributions, current.estimatedAnnualReturn),
      };

      set({ investment: updated });
      await StorageService.set("investments", updated);
    },

    deleteContribution: async (id: string) => {
      const current = get().investment;
      if (!current) return;

      const updatedContributions = current.contributions.filter((c) => c.id !== id);
      const updated: Investment = {
        ...current,
        contributions: updatedContributions,
        summary: buildSummary(updatedContributions, current.estimatedAnnualReturn),
      };

      set({ investment: updated });
      await StorageService.set("investments", updated);
    },

    updateProjections: () => {
      const current = get().investment;
      if (!current) return;

      const projections = InvestmentCalculator.calculateProjections(
        current.startMonth,
        current.monthlyContribution,
        current.estimatedAnnualReturn,
        current.horizonMonths ?? 12,
        current.initialPortfolio ?? 0,
      );

      const updated = { ...current, projections };
      StorageService.set("investments", updated);
      set({ investment: updated });
    },
  };
});
