import { CATEGORY_LABELS } from "../../utils/constants";
import { Expense, ExpenseCategory } from "../../types/expense";
import { categoryOptions } from "../simple-mode/CategoryIllustration";

/** Categories a manual expense can be logged under. */
export const EXPENSE_FORM_CATEGORIES: ExpenseCategory[] = [
  "Food & Drink",
  "Transportation",
  "Shopping",
  "Utilities",
  "Entertainment",
  "Health",
  "Investment",
  "Other",
];

export const categoryLabel = (c: string) => CATEGORY_LABELS[c] || c;

/** Category name to feed <CategoryIllustration>; allocation records use the transfer drawing. */
export const illustrationCategory = (e: Expense) => (e.type === "allocation" ? "Account Transfer" : e.category);

export const expenseTitle = (e: Expense) => e.note || categoryLabel(e.category);

/**
 * Select options for expense categories, with the Simple-mode illustrations.
 * `extra` adds categories found in the data (e.g. "Subscription", "Rent" from posted recurring bills).
 */
export const expenseCategoryOptions = (size?: number, extra: string[] = []) => {
  const names = [...EXPENSE_FORM_CATEGORIES, ...extra.filter((c) => !(EXPENSE_FORM_CATEGORIES as string[]).includes(c))];
  return categoryOptions(names, "expense", size).map((o) => ({ ...o, label: categoryLabel(o.value) }));
};

/** Display info for the account/card an expense was paid from. */
export interface PaidFrom {
  bank: string;
  label: string;
}
