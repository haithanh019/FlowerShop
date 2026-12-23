import AccountShell from "@/components/layouts/account-shell";
import SectionTitle from "@/components/ui/section-title";
import PageTitle from "@/components/ui/page-title";
import AddressBook from "@/features/addresses/address-book";
import LogoutButton from "@/features/auth/logout-button";
import ProfileForm from "@/features/profile/profile-form";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Tài khoản", robots: { index: false, follow: false } };

export default async function AccountPage() {
  const accountId = await requireRouteRole("/account");
  return (
    <AccountShell current="/account">
      <PageTitle>Tài khoản</PageTitle>
      <section aria-labelledby="profile-title" className="mt-5">
        <SectionTitle id="profile-title" className="mb-5">
          Thông tin cá nhân
        </SectionTitle>
        <ProfileForm accountId={accountId} />
      </section>
      <section
        aria-labelledby="addresses-title"
        className="mt-6 border-t border-border pt-6 sm:mt-8 sm:pt-8"
      >
        <AddressBook accountId={accountId} />
      </section>
      {/* Wider screens have it in the account menu of the header. */}
      <LogoutButton className="mt-8 w-full md:hidden" />
    </AccountShell>
  );
}
