"use client";

import { startTransition } from "react";
import { useRouter } from "next/navigation";

export default function Error({ reset }: { reset: () => void }) {
  const router = useRouter();

  function tryAgain() {
    startTransition(() => {
      router.refresh(); // run the server code again
      reset();          // clear the error and re-render
    });
  }

  return (
    <div>
      <h2>Something went wrong</h2>
      <button onClick={tryAgain}>Try again</button>
    </div>
  );
}