import { cn } from "@/lib/utils/cn";
import type { HTMLAttributes } from "react";

export function Container({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-3 sm:px-4", className)} {...props} />;
}
