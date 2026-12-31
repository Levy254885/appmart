import { StoreShell } from "@/components/layout/StoreShell";

export const revalidate = 300;

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return <StoreShell>{children}</StoreShell>;
}
