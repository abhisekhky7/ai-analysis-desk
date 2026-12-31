"use client";

import { useSearchParams,useRouter, usePathname } from "next/navigation";
import {  } from "next/router";

export default function search() {
    const router = useRouter()
  const searchParams = useSearchParams();
  const pathname = usePathname()

  const handleInputChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set("query", value);
    } else {
      params.delete("query");
    }

    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname,{scroll:false} )
  };

  return (
    <div className="">
      <label />
      <input
        type="text"
        name="company"
        placeholder="Search"
        defaultValue={searchParams.get("query") ?? ""}
        onChange={(e) => handleInputChange(e.target.value)}
        className="outline-none border border-white"
      />
    </div>
  );
}
