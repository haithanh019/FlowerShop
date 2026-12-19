import AddressBook from "@/features/addresses/address-book";
import ProfileForm from "@/features/profile/profile-form";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Tài khoản", robots: { index: false, follow: false } };

export default async function AccountPage() {
  const accountId = await requireRouteRole("/account");
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12"
    >
      <h1 className="font-display text-3xl font-semibold text-primary sm:text-4xl">Tài khoản</h1>
      <section
        aria-labelledby="profile-title"
        className="mt-8 rounded-panel border border-border bg-surface p-5 shadow-panel sm:p-8"
      >
        <h2 id="profile-title" className="mb-5 text-lg font-semibold text-foreground">
          Thông tin cá nhân
        </h2>
        <ProfileForm accountId={accountId} />
      </section>
      <section
        aria-labelledby="addresses-title"
        className="mt-8 rounded-panel border border-border bg-surface p-5 shadow-panel sm:p-8"
      >
        <AddressBook accountId={accountId} />
      </section>
    </main>
  );
}
