// Pure financial math shared by API routes and client pages.

export interface CompoundPoint {
  year: number;
  balance: number;
  contributed: number;
  interest: number;
}

export function compoundInterest(
  principal: number,
  monthlyContribution: number,
  annualRatePct: number,
  years: number,
  compoundsPerYear = 12
): CompoundPoint[] {
  const r = annualRatePct / 100;
  const points: CompoundPoint[] = [];
  let balance = principal;
  let contributed = principal;
  const contribPerPeriod = (monthlyContribution * 12) / compoundsPerYear;
  points.push({ year: 0, balance, contributed, interest: 0 });
  for (let y = 1; y <= years; y++) {
    for (let p = 0; p < compoundsPerYear; p++) {
      balance = balance * (1 + r / compoundsPerYear) + contribPerPeriod;
      contributed += contribPerPeriod;
    }
    points.push({
      year: y,
      balance: round2(balance),
      contributed: round2(contributed),
      interest: round2(balance - contributed),
    });
  }
  return points;
}

// --- debt payoff ---

export interface DebtInput {
  id: number;
  name: string;
  balance: number;
  apr: number;
  min_payment: number;
}

export interface DebtPayoffResult {
  months: number;
  payoffDate: string;
  totalInterest: number;
  totalPaid: number;
  perDebt: { id: number; name: string; payoffMonth: number; payoffDate: string; interestPaid: number }[];
  timeline: { month: number; label: string; totalBalance: number }[];
  warning?: string;
}

export function debtPayoff(
  debts: DebtInput[],
  extraMonthly: number,
  strategy: "avalanche" | "snowball"
): DebtPayoffResult {
  const working = debts
    .filter((d) => d.balance > 0)
    .map((d) => ({ ...d, balance: d.balance, interestPaid: 0, payoffMonth: 0 }));
  const order = [...working].sort((a, b) =>
    strategy === "avalanche" ? b.apr - a.apr : a.balance - b.balance
  );
  const start = new Date();
  const timeline: DebtPayoffResult["timeline"] = [
    { month: 0, label: monthLabel(start, 0), totalBalance: round2(sum(working.map((d) => d.balance))) },
  ];
  let month = 0;
  let totalInterest = 0;
  let totalPaid = 0;
  const MAX_MONTHS = 1200;

  while (working.some((d) => d.balance > 0.005) && month < MAX_MONTHS) {
    month++;
    // accrue interest
    for (const d of working) {
      if (d.balance <= 0.005) continue;
      const i = (d.balance * d.apr) / 100 / 12;
      d.balance += i;
      d.interestPaid += i;
      totalInterest += i;
    }
    // minimum payments
    let extra = extraMonthly;
    for (const d of working) {
      if (d.balance <= 0.005) continue;
      const pay = Math.min(d.min_payment, d.balance);
      d.balance -= pay;
      totalPaid += pay;
      // freed-up minimums from paid-off debts roll into extra (debt snowball effect)
    }
    for (const d of working) {
      if (d.balance <= 0.005 && d.payoffMonth === 0) d.payoffMonth = month;
    }
    // rolled-over minimums of already-paid-off debts
    extra += sum(working.filter((d) => d.balance <= 0.005).map((d) => d.min_payment));
    // extra payment to priority debt
    for (const d of order) {
      if (extra <= 0) break;
      const live = working.find((w) => w.id === d.id)!;
      if (live.balance <= 0.005) continue;
      const pay = Math.min(extra, live.balance);
      live.balance -= pay;
      totalPaid += pay;
      extra -= pay;
      if (live.balance <= 0.005 && live.payoffMonth === 0) live.payoffMonth = month;
    }
    timeline.push({
      month,
      label: monthLabel(start, month),
      totalBalance: round2(sum(working.map((d) => Math.max(0, d.balance)))),
    });
  }

  const stalled = month >= MAX_MONTHS;
  return {
    months: month,
    payoffDate: monthLabel(start, month),
    totalInterest: round2(totalInterest),
    totalPaid: round2(totalPaid),
    perDebt: working.map((d) => ({
      id: d.id,
      name: d.name,
      payoffMonth: d.payoffMonth,
      payoffDate: monthLabel(start, d.payoffMonth),
      interestPaid: round2(d.interestPaid),
    })),
    timeline,
    warning: stalled
      ? "Payments are too low to ever pay off these debts — balances grow faster than payments."
      : undefined,
  };
}

// --- wealth projection ---

export interface AssetInput {
  id: number;
  name: string;
  type: string; // investment | retirement_401k | house | cash | other
  value: number;
  annual_growth_pct: number;
  monthly_contribution: number;
  employer_match_monthly: number;
}

export interface ProjectionPoint {
  year: number;
  total: number;
  [assetName: string]: number;
}

export function wealthProjection(
  assets: AssetInput[],
  years: number,
  extraMonthlySavings = 0,
  extraSavingsGrowthPct = 7
): { points: ProjectionPoint[]; finalTotal: number } {
  const balances = assets.map((a) => a.value);
  const points: ProjectionPoint[] = [];
  let extraBalance = 0;

  const snapshot = (year: number) => {
    const pt: ProjectionPoint = { year, total: 0 };
    assets.forEach((a, i) => {
      pt[a.name] = round2(balances[i]);
      pt.total += balances[i];
    });
    if (extraMonthlySavings > 0) {
      pt["Extra savings"] = round2(extraBalance);
      pt.total += extraBalance;
    }
    pt.total = round2(pt.total);
    return pt;
  };

  points.push(snapshot(0));
  for (let y = 1; y <= years; y++) {
    for (let m = 0; m < 12; m++) {
      assets.forEach((a, i) => {
        balances[i] *= 1 + a.annual_growth_pct / 100 / 12;
        balances[i] += a.monthly_contribution + a.employer_match_monthly;
      });
      extraBalance *= 1 + extraSavingsGrowthPct / 100 / 12;
      extraBalance += extraMonthlySavings;
    }
    points.push(snapshot(y));
  }
  return { points, finalTotal: points[points.length - 1].total };
}

// --- budget analysis ---

export const BUCKETS = ["need", "want", "saving"] as const;
export type Bucket = (typeof BUCKETS)[number];

export const CATEGORY_BUCKETS: Record<string, Bucket> = {
  Rent: "need",
  Mortgage: "need",
  Utilities: "need",
  Groceries: "need",
  Insurance: "need",
  Healthcare: "need",
  Transportation: "need",
  "Debt Payment": "need",
  Childcare: "need",
  Phone: "need",
  Internet: "need",
  "Dining Out": "want",
  Entertainment: "want",
  Shopping: "want",
  Travel: "want",
  Subscriptions: "want",
  "Personal Care": "want",
  Hobbies: "want",
  Gifts: "want",
  Savings: "saving",
  Investing: "saving",
  Retirement: "saving",
  "Emergency Fund": "saving",
  Other: "want",
};

export const CATEGORIES = Object.keys(CATEGORY_BUCKETS);

export function guessBucket(category: string): Bucket {
  return CATEGORY_BUCKETS[category] ?? "want";
}

// Map a Plaid personal-finance category to our category names.
export function mapPlaidCategory(plaidPrimary: string | undefined): string {
  const map: Record<string, string> = {
    FOOD_AND_DRINK: "Dining Out",
    GENERAL_MERCHANDISE: "Shopping",
    TRANSPORTATION: "Transportation",
    TRAVEL: "Travel",
    RENT_AND_UTILITIES: "Utilities",
    MEDICAL: "Healthcare",
    ENTERTAINMENT: "Entertainment",
    PERSONAL_CARE: "Personal Care",
    GENERAL_SERVICES: "Other",
    LOAN_PAYMENTS: "Debt Payment",
    HOME_IMPROVEMENT: "Other",
    GOVERNMENT_AND_NON_PROFIT: "Other",
    BANK_FEES: "Other",
    TRANSFER_OUT: "Savings",
    INCOME: "Other",
  };
  return map[plaidPrimary ?? ""] ?? "Other";
}

function sum(nums: number[]): number {
  return nums.reduce((a, b) => a + b, 0);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function monthLabel(start: Date, monthsAhead: number): string {
  const d = new Date(start.getFullYear(), start.getMonth() + monthsAhead, 1);
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}
