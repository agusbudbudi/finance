/**
 * Map any expense category (full-mode names, legacy keys, recurring-bill categories) to one of the
 * monthly spending-limit keys used by budgets: food, transport, utilities, shopping, entertainment,
 * health, investment, other. Unknown categories fall into "other" so nothing silently disappears.
 */
const LIMIT_KEY: Record<string, string> = {
  "food & drink": "food",
  food: "food",
  transportation: "transport",
  transport: "transport",
  utilities: "utilities",
  shopping: "shopping",
  entertainment: "entertainment",
  health: "health",
  investment: "investment",
  other: "other",
  // Recurring bill categories (Bills page)
  subscription: "entertainment",
  rent: "other",
  insurance: "health",
  loan: "other",
};

export const toLimitKey = (category: string) => LIMIT_KEY[category.trim().toLowerCase()] ?? "other";
