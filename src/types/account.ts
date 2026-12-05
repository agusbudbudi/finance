export type AccountType =
  | "savings"
  | "checking"
  | "deposit"
  | "investment"
  | "ewallet";
export type AccountPurpose =
  | "salary_savings"
  | "daily_spending"
  | "family_allocation"
  | "freelance"
  | "emergency_fund"
  | "investment";

export interface Account {
  id: string;
  name: string;
  bank: string;
  type: AccountType;
  purpose: AccountPurpose;
  balance: number;
  isActive: boolean;
  isSalaryAccount?: boolean;
  targetAmount?: number;
  /**
   * Simple mode, for accounts without e-statements (cash, e-wallets): the balance at the start of
   * `startingMonth` (YYYY-MM). Later months roll forward from it with transactions.
   */
  startingBalance?: number;
  startingMonth?: string;
}

export interface AccountsStore {
  accounts: Account[];
  setAccounts: (accounts: Account[]) => Promise<void>;
  addAccount: (account: Account) => Promise<void>;
  updateAccount: (id: string, updates: Partial<Account>) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  getAccountById: (id: string) => Account | undefined;
}
