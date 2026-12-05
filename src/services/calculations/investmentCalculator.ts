import { addMonths, format, parseISO } from "date-fns";
import {
  InvestmentProjection,
  InvestmentContribution,
} from "../../types/investment";

export class InvestmentCalculator {
  /**
   * Calculate investment projections using monthly compounding.
   */
  static calculateProjections(
    startMonth: string,
    monthlyContribution: number,
    annualReturn: number,
    months: number = 12,
    initialPortfolio: number = 0,
  ): InvestmentProjection[] {
    const projections: InvestmentProjection[] = [];
    const monthlyReturn = annualReturn / 12;

    let cumulativeValue = Math.max(0, initialPortfolio);
    const start = parseISO(`${startMonth}-01`);

    for (let i = 0; i < months; i++) {
      const monthStr = format(addMonths(start, i), "yyyy-MM");

      // Add monthly contribution and apply monthly return
      cumulativeValue += monthlyContribution;
      cumulativeValue *= 1 + monthlyReturn;

      projections.push({
        month: monthStr,
        contribution: monthlyContribution,
        cumulativeContribution: Math.max(0, initialPortfolio) + monthlyContribution * (i + 1),
        estimatedValue: Math.round(cumulativeValue),
      });
    }

    return projections;
  }

  /**
   * Calculate total contributed amount
   */
  static getTotalContributed(contributions: InvestmentContribution[]): number {
    return contributions.reduce((sum, c) => sum + c.amount, 0);
  }

  /**
   * Calculate estimated current value
   */
  static getEstimatedValue(
    contributions: InvestmentContribution[],
    annualReturn: number,
  ): number {
    const monthlyReturn = annualReturn / 12;
    const now = new Date();

    return contributions.reduce((total, contribution) => {
      const contributionDate = new Date(contribution.contributedAt);
      const monthsElapsed = this.getMonthsDifference(contributionDate, now);

      // Compound the contribution
      const value =
        contribution.amount * Math.pow(1 + monthlyReturn, monthsElapsed);
      return total + value;
    }, 0);
  }

  /**
   * Calculate months between two dates
   */
  private static getMonthsDifference(start: Date, end: Date): number {
    const months =
      (end.getFullYear() - start.getFullYear()) * 12 +
      (end.getMonth() - start.getMonth());
    return Math.max(0, months);
  }

  /**
   * Calculate return rate
   */
  static getReturnRate(totalContributed: number, currentValue: number): number {
    if (totalContributed === 0) return 0;
    return (currentValue - totalContributed) / totalContributed;
  }

  /**
   * Calculate estimated return amount
   */
  static getEstimatedReturn(
    totalContributed: number,
    currentValue: number,
  ): number {
    return currentValue - totalContributed;
  }

  /**
   * Project future value
   */
  static projectFutureValue(
    currentValue: number,
    monthlyContribution: number,
    annualReturn: number,
    months: number,
  ): number {
    const monthlyReturn = annualReturn / 12;
    let futureValue = currentValue;

    for (let i = 0; i < months; i++) {
      futureValue = (futureValue + monthlyContribution) * (1 + monthlyReturn);
    }

    return Math.round(futureValue);
  }
}
