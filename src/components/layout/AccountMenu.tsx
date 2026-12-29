"use client";
import Link from "next/link";
import { User } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export function AccountMenu() {
  const { user, loading } = useAuth();
  const first = user?.displayName?.split(" ")[0];
  return (
    <Link href={user ? "/account/profile" : "/account/login"} className="hidden items-center gap-1.5 text-sm font-medium hover:text-brand lg:flex">
      <User className="h-5 w-5" />
      {loading ? "Account" : user ? `Hi, ${first ?? "there"}` : "Log in"}
    </Link>
  );
}
