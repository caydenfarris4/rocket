import { TableSpec } from "./crud";
import { BUCKETS, CATEGORIES } from "./finance";

export const expenseSpec: TableSpec = {
  date: { type: "string", required: true },
  amount: { type: "number", required: true },
  merchant: { type: "string", required: true },
  category: { type: "string", enum: CATEGORIES },
  bucket: { type: "string", enum: [...BUCKETS] },
  notes: { type: "string" },
  account_id: { type: "number" },
};

export const accountSpec: TableSpec = {
  name: { type: "string", required: true },
  type: {
    type: "string",
    enum: ["checking", "savings", "credit", "investment", "retirement", "property", "loan", "other"],
  },
  institution: { type: "string" },
  balance: { type: "number" },
};

export const debtSpec: TableSpec = {
  name: { type: "string", required: true },
  balance: { type: "number", required: true },
  apr: { type: "number", required: true },
  min_payment: { type: "number", required: true },
  kind: {
    type: "string",
    enum: ["credit_card", "student_loan", "auto_loan", "mortgage", "personal_loan", "medical", "other"],
  },
};

export const assetSpec: TableSpec = {
  name: { type: "string", required: true },
  type: { type: "string", enum: ["investment", "retirement_401k", "house", "cash", "other"] },
  value: { type: "number", required: true },
  annual_growth_pct: { type: "number" },
  monthly_contribution: { type: "number" },
  employer_match_monthly: { type: "number" },
  notes: { type: "string" },
};

export const incomeSpec: TableSpec = {
  name: { type: "string", required: true },
  amount: { type: "number", required: true },
  frequency: { type: "string", enum: ["monthly", "biweekly", "weekly", "annual", "one_time"] },
  type: { type: "string", enum: ["salary", "side_hustle", "passive", "bonus", "other"] },
  notes: { type: "string" },
};

export const budgetSpec: TableSpec = {
  name: { type: "string", required: true },
  monthly_income: { type: "number", required: true },
  needs_pct: { type: "number" },
  wants_pct: { type: "number" },
  savings_pct: { type: "number" },
  is_active: { type: "number" },
};

// Normalize an income stream to a monthly amount.
export function monthlyAmount(amount: number, frequency: string): number {
  switch (frequency) {
    case "weekly":
      return (amount * 52) / 12;
    case "biweekly":
      return (amount * 26) / 12;
    case "annual":
      return amount / 12;
    case "one_time":
      return 0;
    default:
      return amount;
  }
}
