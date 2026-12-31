import type { Company } from "@/lib/sec";
import Link from "next/link";

export default function CompaniesList({
  companies,
  start,
}: {
  companies: Company[];
  start: number;
}) {
  if (companies.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 px-6 py-12 text-center">
        <h2 className="text-base font-semibold text-zinc-100">
          No companies found
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Try adjusting your search or filter criteria.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 shadow-lg">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-zinc-800 text-left text-sm">
          <thead className="bg-zinc-900 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            <tr>
              <th scope="col" className="w-16 px-4 py-3 text-right">
                No.
              </th>
              <th scope="col" className="w-28 px-4 py-3">
                Ticker
              </th>
              <th scope="col" className="px-4 py-3">
                Company
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-zinc-800/80 bg-zinc-950">
            {companies.map((company, index) => (
              <tr
                key={`${company.cik_str}-${company.ticker}`}
                className="transition-colors hover:bg-zinc-900/80 relative"
              >
                <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-zinc-500 tabular-nums">
                  {start + index + 1}
                  <Link href={`/company/${company.cik_str}`} className="after:absolute after:inset-0"/>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <span className="inline-flex items-center rounded-md bg-blue-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-blue-400 ring-1 ring-inset ring-blue-500/20">
                    {company.ticker}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium text-zinc-100">
                  {company.title}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}