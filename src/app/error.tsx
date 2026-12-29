"use client";
import { Button } from "@/components/ui/Button";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="text-xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">The page could not be loaded. Try again in a moment.</p>
      <Button onClick={reset} className="mt-4">Try again</Button>
    </div>
  );
}
