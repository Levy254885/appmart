"use client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";

export function LogoutButton() {
  const { logout } = useAuth();
  return <Button variant="outline" onClick={() => void logout()}>Log out</Button>;
}
