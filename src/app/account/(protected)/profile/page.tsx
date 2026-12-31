import type { Metadata } from "next";
import { LogoutButton } from "@/components/account/LogoutButton";
import { ProfileForm } from "@/components/account/ProfileForm";
import { Container } from "@/components/ui/Container";
import { requireUser } from "@/lib/auth/server";
import { getCustomer } from "@/services/users";

export const metadata: Metadata = { title: "Profile", robots: { index: false } };

export default async function ProfilePage() {
  const session = await requireUser();
  const customer = await getCustomer(session.uid);
  return (
    <Container className="space-y-4 py-4">
      <h1 className="text-lg font-bold">Your profile</h1>
      {customer ? (
        <ProfileForm customer={customer} />
      ) : (
        <p className="rounded-card bg-white p-4 text-sm">Your profile could not be loaded. Log out and sign in again.</p>
      )}
      <LogoutButton />
    </Container>
  );
}
