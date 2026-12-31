import { google } from "@ai-sdk/google";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import {
  buildFinancialTable,
  getCompanyFact,
  getCompanySubmissions,
  type FinancialTableData,
} from "@/lib/sec";

function formatFinancialContext(
  name: string,
  ticker: string,
  cik: string,
  table: FinancialTableData
): string {
  if (table.years.length === 0) {
    return `Company: ${name} (${ticker}, CIK: ${cik})\nNo standard US-GAAP annual figures are available in SEC Company Facts.`;
  }

  const lines: string[] = [
    `Company: ${name} (${ticker}, CIK: ${cik})`,
    `Fiscal Years Available: ${table.years.map((y) => `FY ${y}`).join(", ")}`,
    `Currency: USD (exact unrounded values from SEC 10-K filings)`,
    "",
  ];

  for (const row of table.rows) {
    const entries = table.years.map((year) => {
      const val = row.values[year];
      return `FY ${year}: ${val === null ? "—" : `$${val.toLocaleString("en-US")}`}`;
    });
    lines.push(`- ${row.label}: ${entries.join(" | ")}`);
  }

  return lines.join("\n");
}

export async function POST(req: Request) {
  const { messages, cik }: { messages: UIMessage[]; cik?: string } =
    await req.json();

  if (!cik) {
    return new Response(JSON.stringify({ error: "Missing company CIK." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const [facts, submissions] = await Promise.all([
    getCompanyFact(cik),
    getCompanySubmissions(cik),
  ]);

  if (!facts && !submissions) {
    return new Response(JSON.stringify({ error: "Company not found." }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const name = submissions?.name || facts?.entityName || "Unknown Company";
  const ticker = submissions?.tickers?.[0] || "—";
  const table = buildFinancialTable(facts);
  const financialContext = formatFinancialContext(name, ticker, cik, table);

  const systemPrompt = `You are a careful financial analyst assistant answering questions about ${name} (${ticker}).

STRICT RULES:
1. Answer ONLY using the SEC financial data provided below. Do NOT use outside knowledge, guesses, or estimates.
2. If the user asks about anything not included in the data below (such as executives/CEO, stock price, guidance, competitors, or qualitative 10-K narrative), clearly state that the provided financial data does not include that information.
3. Always state the fiscal year (e.g., "FY 2025") next to every number you cite.
4. When computing ratios (like profit margin = Net Income / Revenue) or growth rates ((this year - last year) / last year), show the calculation briefly so the user can verify your math.
5. Treat "—" as missing data, never as 0.
6. Use plain text and simple inline math (e.g., "Net Income / Revenue = $57.05B / $182.45B = 31.27%"). Do NOT use LaTeX syntax (no $$, \frac, or \text).

DATA:
${financialContext}`;

  const result = streamText({
    model: google("gemini-3.8-flash"),
    system: systemPrompt,
    messages: await convertToModelMessages(messages),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}