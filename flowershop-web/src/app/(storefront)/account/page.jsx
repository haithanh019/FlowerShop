import AccountShell from "@/components/layouts/account-shell";
import PageTitle from "@/components/ui/page-title";
import AddressBook from "@/features/addresses/address-book";
import ProfileForm from "@/features/profile/profile-form";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Tài khoản", robots: { index: false, follow: false } };

export default async function AccountPage() {
  const accountId = await requireRouteRole("/account");
  return (
    <AccountShell current="/account">
      <PageTitle>Tài khoản</PageTitle>
      <section
        aria-labelledby="profile-title"
        className="mt-8 rounded-panel border border-border bg-surface p-5 sm:p-8"
      >
        <h2 id="profile-title" className="mb-5 font-display text-2xl font-semibold text-foreground">
          Thông tin cá nhân
        </h2>
        <ProfileForm accountId={accountId} />
      </section>
      <section
        aria-labelledby="addresses-title"
        className="mt-8 rounded-panel border border-border bg-surface p-5 sm:p-8"
      >
        <AddressBook accountId={accountId} />
      </section>
    </AccountShell>
  );
}
