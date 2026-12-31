export type Company = {
  title: string;
  ticker: string;
  cik_str: number;
};

export interface CompanySubmissions {
  cik: string;
  name: string;
  entityName: string;
  sic?: string;
  sicDescription?: string;
  tickers?: string[];
  exchanges?: string[];
  fiscalYearEnd?: string; // e.g. "0928" or "1231"
  filings?: {
    recent: {
      accessionNumber: string[];
      filingDate: string[];
      form: string[];
      primaryDocument: string[];
    };
  };
}

export interface FinancialTableData {
  years: string[];
  rows: {
    key: "revenue" | "netIncome" | "assets" | "liabilities" | "operatingCashFlow";
    label: string;
    values: Record<string, number | null>;
  }[];
}

export interface SecFilingLink {
  form: "10-K" | "10-Q";
  filingDate: string;
  accessionNumber: string;
  primaryDocument: string;
  url: string;
}

export interface CompanyFacts {
  cik: number | string;
  entityName: string;
  facts?: {
    "us-gaap"?: Record<
      string,
      {
        units?: {
          USD?: Array<{
            start?: string;
            end: string;
            val: number;
            accn: string;
            fy: number;
            fp: string;
            form: string;
            filed: string;
            frame?: string;
          }>;
        };
      }
    >;
  };
}

const userAgent = process.env.SEC_USER_AGENT;

export async function getCompanies(): Promise<Company[]> {
  if (!userAgent) throw new Error("SEC_USER_AGENT is not defined");

  const res = await fetch("https://www.sec.gov/files/company_tickers.json", {
    headers: { "User-Agent": userAgent },
    // next: { revalidate: 86400 }, // cache for 1 day
  });

  if (!res.ok) throw new Error(`Failed to fetch companies data: ${res.status}`);

  const data: Record<string, Company> = await res.json();
  console.log("data fetched successfully");
  return Object.values(data);
}

export async function getCompanyFact(
  cik: string,
): Promise<CompanySubmissions | null> {
  if (!userAgent) throw new Error("SEC_USER_AGENT is not defined");

  cik = cik.padStart(10, "0");

  const res = await fetch(
    `https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`,
    {
      headers: { "User-Agent": userAgent },
    },
  );

  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to fetch company facts: ${res.status}`);

  return res.json();
}

export async function getCompanySubmissions(
  cik: string,
): Promise<CompanySubmissions | null> {
  if (!userAgent) {
    throw new Error("SEC_USER_AGENT is not defined");
  }
  const paddedCik = cik.padStart(10, "0");
  const res = await fetch(
    `https://data.sec.gov/submissions/CIK${paddedCik}.json`,
    {
      headers: {
        "User-Agent": userAgent,
        Accept: "application/json",
      },
    //   next: { revalidate: 3600 }, // cache for 1 hour
    },
  );

  if (!res.ok) return null;
  if (!res.ok) throw new Error(`Failed to fetch company facts: ${res.status}`);

  return res.json();
}



export interface AnnualSeries {
  years: string[]; // e.g. ["2021", "2022", "2023", "2024", "2025"]
  valuesByYear: Record<string, number | null>;
}

export interface FinancialTableData {
  years: string[];
  rows: {
    key: "revenue" | "netIncome" | "assets" | "liabilities" | "operatingCashFlow";
    label: string;
    values: Record<string, number | null>;
  }[];
}

type FactUnitEntry = {
  start?: string;
  end: string;
  val: number;
  accn: string;
  fy: number;
  fp: string;
  form: string;
  filed: string;
  frame?: string;
};

const TAG_CANDIDATES = {
  revenue: [
    "RevenueFromContractWithCustomerExcludingAssessedTax",
    "Revenues",
    "SalesRevenueNet",
  ],
  netIncome: ["NetIncomeLoss"],
  assets: ["Assets"],
  liabilities: ["Liabilities"],
  operatingCashFlow: [
    "NetCashProvidedByUsedInOperatingActivities",
    "CashFlowsFromUsedInOperatingActivities",
  ],
} as const;

function extractAnnualSeries(
  usGaap: Record<string, any> | undefined,
  tags: readonly string[],
  mode: "flow" | "instant",
  limit = 5
): Record<string, number> {
  if (!usGaap) return {};

  const byYear = new Map<string, { filed: string; val: number }>();

  for (const tag of tags) {
    const entries: FactUnitEntry[] | undefined = usGaap[tag]?.units?.USD;
    if (!entries?.length) continue;

    for (const item of entries) {
      if (item.form !== "10-K") continue;
      if (typeof item.val !== "number") continue;

      // Flow metrics (revenue, net income, operating cash flow) need a period range (~full year)
      if (mode === "flow") {
        if (!item.start || !item.end) continue;
        const days =
          (new Date(item.end).getTime() - new Date(item.start).getTime()) /
          (1000 * 60 * 60 * 24);
        if (days < 300 || days > 400) continue;
      }

      // Instant metrics (assets, liabilities) are snapshots on a date—no `start` filter
      const year = item.end.slice(0, 4);
      const prev = byYear.get(year);

      // Prefer the latest filing for a given fiscal year end
      if (!prev || item.filed >= prev.filed) {
        byYear.set(year, { filed: item.filed, val: item.val });
      }
    }

    // If the primary tag already gave us data, don't mix conflicting tags
    if (byYear.size > 0) break;
  }

  const sortedYears = Array.from(byYear.keys()).sort().slice(-limit);
  const result: Record<string, number> = {};
  for (const y of sortedYears) {
    result[y] = byYear.get(y)!.val;
  }
  return result;
}

export function buildFinancialTable(data: CompanyFacts | null): FinancialTableData {
  const usGaap = data?.facts?.["us-gaap"];

  const revenueMap = extractAnnualSeries(usGaap, TAG_CANDIDATES.revenue, "flow");
  const netIncomeMap = extractAnnualSeries(usGaap, TAG_CANDIDATES.netIncome, "flow");
  const operatingCashFlowMap = extractAnnualSeries(
    usGaap,
    TAG_CANDIDATES.operatingCashFlow,
    "flow"
  );
  const assetsMap = extractAnnualSeries(usGaap, TAG_CANDIDATES.assets, "instant");
  const liabilitiesMap = extractAnnualSeries(
    usGaap,
    TAG_CANDIDATES.liabilities,
    "instant"
  );

  const allYears = Array.from(
    new Set([
      ...Object.keys(revenueMap),
      ...Object.keys(netIncomeMap),
      ...Object.keys(assetsMap),
      ...Object.keys(liabilitiesMap),
      ...Object.keys(operatingCashFlowMap),
    ])
  )
    .sort()
    .slice(-5);

  const toRow = (
    key: FinancialTableData["rows"][number]["key"],
    label: string,
    map: Record<string, number>
  ) => ({
    key,
    label,
    values: Object.fromEntries(allYears.map((y) => [y, map[y] ?? null])),
  });

  return {
    years: allYears,
    rows: [
      toRow("revenue", "Revenue", revenueMap),
      toRow("netIncome", "Net Income", netIncomeMap),
      toRow("assets", "Total Assets", assetsMap),
      toRow("liabilities", "Total Liabilities", liabilitiesMap),
      toRow("operatingCashFlow", "Operating Cash Flow", operatingCashFlowMap),
    ],
  };
}

export function extractRecentFilings(
  submissions: CompanySubmissions | null,
  cik: string,
  limit = 8
): SecFilingLink[] {
  const recent = submissions?.filings?.recent;
  if (!recent) return [];

  const cikNoLeadingZeros = String(Number(cik));
  const filings: SecFilingLink[] = [];

  for (let i = 0; i < recent.form.length; i++) {
    const form = recent.form[i];
    if (form !== "10-K" && form !== "10-Q") continue;

    const accessionNumber = recent.accessionNumber[i];
    const primaryDocument = recent.primaryDocument[i];
    const filingDate = recent.filingDate[i];

    if (!accessionNumber || !primaryDocument || !filingDate) continue;

    const accessionNoDashes = accessionNumber.replace(/-/g, "");
    const url = `https://www.sec.gov/Archives/edgar/data/${cikNoLeadingZeros}/${accessionNoDashes}/${primaryDocument}`;

    filings.push({
      form,
      filingDate,
      accessionNumber,
      primaryDocument,
      url,
    });

    if (filings.length >= limit) break;
  }

  return filings;
}