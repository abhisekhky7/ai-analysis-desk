import { getCompanies } from "@/lib/sec";
import CompaniesList from "@/components/companiesList";
import Search from "@/components/search";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ page?: string, query?:string }>;
}) {

  const companies = await getCompanies();
  const { page, query = '' } = await searchParams;
  const pageNumber = Number(page);

  const currentPage =
    Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const PAGE_SIZE = 10;
  const start = (currentPage - 1) * PAGE_SIZE;
  const end = start + PAGE_SIZE;

  const search = query.trim().toLowerCase();

  const filtered = companies.filter((company)=>
    company.ticker.toLowerCase().includes(search) ||
    company.title.toLowerCase().includes(search)
  )

  const visible = filtered.slice(start, end);


  return (
  <div className="mx-auto flex min-h-[42rem] w-full max-w-4xl flex-col items-stretch gap-6 px-4 py-12 sm:p-[6rem]">
  <Search />
  <div className="min-h-[28rem] w-full">
    <CompaniesList companies={visible} start={start} />
  </div>
</div>
  );
}
