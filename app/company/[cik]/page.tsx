import {
  buildFinancialTable,
  extractRecentFilings,
  getCompanyFact,
  getCompanySubmissions,
  type FinancialTableData,
} from "@/lib/sec";
import { RevenueNetIncomeChart, type TrendPoint } from "@/components/RevenueNetIncomeChart";
import { notFound } from "next/navigation";
import { CompanyChat } from "./chat";

function formatFiscalYearEnd(fyEnd?: string): string {
  if (!fyEnd || fyEnd.length !== 4) return "—";
  const month = Number(fyEnd.slice(0, 2));
  const day = Number(fyEnd.slice(2, 4));
  const date = new Date(2000, month - 1, day);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatCompactUsd(value: number | null): string {
  if (value === null || Number.isNaN(value)) return "—";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`;
  return `${sign}$${abs.toLocaleString("en-US")}`;
}

export default async function CompanyInnerPage({
  params,
}: {
  params: Promise<{
    cik: string;
  }>;
}) {
  const { cik } = await params;

  const [data, submissions] = await Promise.all([
    getCompanyFact(cik),
    getCompanySubmissions(cik),
  ]);
  if (!data && !submissions) notFound();

  const table = buildFinancialTable(data);

  function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${(value * 100).toFixed(1)}%`;
}

function buildKeyCards(table: FinancialTableData) {
  const latestYear = table.years.at(-1);
  const prevYear = table.years.at(-2);

  const getRow = (key: FinancialTableData["rows"][number]["key"]) =>
    table.rows.find((r) => r.key === key)?.values ?? {};

  const revValues = getRow("revenue");
  const niValues = getRow("netIncome");

  const latestRev = latestYear ? (revValues[latestYear] ?? null) : null;
  const prevRev = prevYear ? (revValues[prevYear] ?? null) : null;
  const latestNi = latestYear ? (niValues[latestYear] ?? null) : null;

  const profitMargin =
    latestRev !== null && latestRev !== 0 && latestNi !== null
      ? latestNi / latestRev
      : null;

  const revenueGrowth =
    latestRev !== null && prevRev !== null && prevRev !== 0
      ? (latestRev - prevRev) / prevRev
      : null;

  return {
    latestYear: latestYear ? `FY ${latestYear}` : "Latest",
    prevYear: prevYear ? `FY ${prevYear}` : "Prior",
    cards: [
      {
        label: "Latest Revenue",
        value: formatCompactUsd(latestRev),
        sub: latestYear ? `FY ${latestYear}` : "—",
      },
      {
        label: "Net Income",
        value: formatCompactUsd(latestNi),
        sub: latestYear ? `FY ${latestYear}` : "—",
      },
      {
        label: "Profit Margin",
        value: profitMargin === null ? "—" : `${(profitMargin * 100).toFixed(1)}%`,
        sub: latestYear ? `Net ÷ Rev (${latestYear})` : "—",
      },
      {
        label: "Revenue Growth",
        value: formatPercent(revenueGrowth),
        sub: latestYear && prevYear ? `vs FY ${prevYear}` : "YoY",
      },
    ],
  };
}

const kpis = buildKeyCards(table);
const filings = extractRecentFilings(submissions, cik, 8);

const revRow = table.rows.find((r) => r.key === "revenue")?.values ?? {};
const niRow = table.rows.find((r) => r.key === "netIncome")?.values ?? {};

const trendData: TrendPoint[] = table.years.map((year) => ({
  year,
  revenue: revRow[year] ?? null,
  netIncome: niRow[year] ?? null,
}));


  const name = submissions?.name || data?.entityName || "—";
  const ticker = submissions?.tickers?.[0] || "—";
  const exchange = submissions?.exchanges?.[0] || "—";
  const industry = submissions?.sicDescription || "—";
  const fiscalYearEnd = formatFiscalYearEnd(submissions?.fiscalYearEnd);

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      {/* 1. Header */}
      <header className="border-b border-zinc-200 pb-6 dark:border-zinc-800">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {name}
          </h1>
          <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-sm font-medium text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
            {ticker}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <span className="rounded-full border border-zinc-200 px-2.5 py-1 dark:border-zinc-700">
            Exchange: <strong className="text-zinc-900 dark:text-zinc-100">{exchange}</strong>
          </span>
          <span className="rounded-full border border-zinc-200 px-2.5 py-1 dark:border-zinc-700">
            Industry: <strong className="text-zinc-900 dark:text-zinc-100">{industry}</strong>
          </span>
          <span className="rounded-full border border-zinc-200 px-2.5 py-1 dark:border-zinc-700">
            FY End: <strong className="text-zinc-900 dark:text-zinc-100">{fiscalYearEnd}</strong>
          </span>
        </div>
      </header>
      {/* 2. Financial Details Table */}
      <section className="mt-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Financial Details (10-K)
          </h2>
          <span className="text-xs text-zinc-500">Source: SEC Company Facts</span>
        </div>

        {table.years.length === 0 ? (
          <div className="rounded-lg border border-zinc-200 p-6 text-sm text-zinc-500 dark:border-zinc-800">
            No standard US-GAAP annual figures found (common for banks, insurers, or foreign filers).
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-zinc-50 text-xs uppercase text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Metric</th>
                  {table.years.map((year) => (
                    <th key={year} className="px-4 py-3 text-right font-medium">
                      FY {year}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {table.rows.map((row) => (
                  <tr key={row.key} className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40">
                    <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                      {row.label}
                    </td>
                    {table.years.map((year) => (
                      <td
                        key={year}
                        className="px-4 py-3 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300"
                      >
                        {formatCompactUsd(row.values[year] ?? null)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3. Key Numbers (4 Cards) */}
      <section className="mt-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.cards.map((card) => (
            <div
              key={card.label}
              className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
            >
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                {card.label}
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-zinc-500">{card.sub}</p>
            </div>
          ))}
        </div>
      </section>
      {/* 4. Recent 10-K & 10-Q Filings */}
      <section className="mt-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Recent Filings (10-K &amp; 10-Q)
          </h2>
          <span className="text-xs text-zinc-500">Source: SEC Submissions API</span>
        </div>

        {filings.length === 0 ? (
          <div className="rounded-lg border border-zinc-200 p-6 text-sm text-zinc-500 dark:border-zinc-800">
            No recent 10-K or 10-Q filings found.
          </div>
        ) : (
          <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {filings.map((filing) => (
              <a
                key={filing.accessionNumber}
                href={filing.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between px-4 py-3 text-sm transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
              >
                <div className="flex items-center gap-3">
                  <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-xs font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                    {filing.form}
                  </span>
                  <span className="font-mono text-xs text-zinc-500">
                    {filing.accessionNumber}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-zinc-600 dark:text-zinc-400">
                    {filing.filingDate}
                  </span>
                  <span className="text-xs font-medium text-zinc-400">↗</span>
                </div>
              </a>
            ))}
          </div>
        )}
      </section>

      {/* 5. 5-Year Trend Chart */}
      <section className="mt-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Revenue &amp; Net Income Trend
          </h2>
          <span className="text-xs text-zinc-500">Source: SEC Company Facts</span>
        </div>
        <RevenueNetIncomeChart data={trendData} />
      </section>
      {/* Ask AI (v1 - table numbers) */}
    <CompanyChat cik={cik} companyName={name} />

    </main>
  );
}