export interface CreditCardTransaction {
  id: string;
  date: string;
  merchant: string;
  category: string;
  amount: number;
}

export interface CreditCardStatement {
  id: string;
  month: string;
  statementDate: string;
  dueDate: string;
  totalSpent: number;
  isPaid: boolean;
  paidAt: string | null;
  transactions: CreditCardTransaction[];
}

export interface CreditCard {
  id: string;
  bank: string;
  cardName: string;
  lastFourDigits: string;
  creditLimit: number;
  billingCycle: {
    statementDate: number;
    dueDate: number;
  };
  statements: CreditCardStatement[];
  currentMonth: {
    spent: number;
    availableCredit: number;
    utilizationRate: number;
    transactions: CreditCardTransaction[];
  };
}

export interface CreditCardStore {
  cards: CreditCard[];
  setCards: (cards: CreditCard[]) => Promise<void>;
  addCard: (card: CreditCard) => Promise<void>;
  updateCard: (id: string, updates: Partial<CreditCard>) => Promise<void>;
  addTransaction: (cardId: string, transaction: CreditCardTransaction) => Promise<void>;
  /** Remove a current-cycle transaction. Resolves false if it isn't in the current cycle (e.g. already billed). */
  removeTransaction: (cardId: string, transactionId: string) => Promise<boolean>;
  markStatementPaid: (cardId: string, statementId: string) => Promise<void>;
  /**
   * Bill the current cycle: move its transactions into a new unpaid statement dated today
   * (due on the card's due day next month) and start an empty cycle. Throws "empty" when there's
   * nothing to bill and "exists" when this month already has a statement.
   */
  closeCycle: (cardId: string) => Promise<CreditCardStatement>;
}
