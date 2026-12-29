import { SettingsForm } from "@/components/admin/SettingsForm";
import { PaymentConfigForm } from "@/components/admin/PaymentConfigForm";
import { getPublicSettings } from "@/services/settings";
import { ReferralSettingsForm } from "@/components/admin/ReferralSettingsForm";
import { getReferralConfig } from "@/services/referral";
import { getPaymentConfig } from "@/services/checkout/config";

export const metadata = { title: "Settings" };

export default async function Page() {
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Settings</h1>
      <SettingsForm settings={await getPublicSettings()} />
      <ReferralSettingsForm config={await getReferralConfig()} />
      <PaymentConfigForm config={await getPaymentConfig()} keyPresent={Boolean(process.env.PAYSTACK_SECRET_KEY)} />
      <p className="max-w-2xl text-xs text-muted">Delivery methods are under Shipping. Notification settings arrive in Phase 6.</p>
    </div>
  );
}
