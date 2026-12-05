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
  /** Id of the Simple mode "Bayar Kartu Kredit" transaction that paid it (absent = marked paid by hand). */
  paidByTxId?: string;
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

export interface BillPayment {
  txId: string;
  /** Card the payment names; absent = settle whichever card's statement fits. */
  cardId?: string;
  date: string; // YYYY-MM-DD
  amount: number;
}

export interface CreditCardStore {
  cards: CreditCard[];
  setCards: (cards: CreditCard[]) => Promise<void>;
  addCard: (card: CreditCard) => Promise<void>;
  updateCard: (id: string, updates: Partial<CreditCard>) => Promise<void>;
  /** Remove a card with its statements and cycle. Expenses that used it stay in Spending. */
  removeCard: (id: string) => Promise<void>;
  addTransaction: (cardId: string, transaction: CreditCardTransaction) => Promise<void>;
  /** Remove a current-cycle transaction. Resolves false if it isn't in the current cycle (e.g. already billed). */
  removeTransaction: (cardId: string, transactionId: string) => Promise<boolean>;
  markStatementPaid: (cardId: string, statementId: string) => Promise<void>;
  /**
   * Settle the oldest unpaid statement a bill payment covers: dated on or before the payment and
   * for no more than the amount paid. Resolves the statement marked paid, or null when none fits.
   */
  applyBillPayment: (payment: BillPayment) => Promise<CreditCardStatement | null>;
  /** Undo applyBillPayment for a payment that was deleted or edited. */
  revertBillPayment: (txId: string) => Promise<void>;
  /**
   * Bill the current cycle: move its transactions into a new unpaid statement dated today
   * (due on the card's due day next month) and start an empty cycle. Throws "empty" when there's
   * nothing to bill and "exists" when this month already has a statement.
   */
  closeCycle: (cardId: string) => Promise<CreditCardStatement>;
  /**
   * Bill every statement day that has passed without a statement: charges dated on or before that
   * day become its statement, later ones stay in the cycle. Resolves the statements created.
   */
  autoCloseCycles: (today?: Date) => Promise<CreditCardStatement[]>;
}
