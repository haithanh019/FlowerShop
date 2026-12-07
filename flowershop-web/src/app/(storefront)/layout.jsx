import CustomerFooter from "@/components/layouts/customer-footer";
import CustomerHeader from "@/components/layouts/customer-header";
import MobileNavigation from "@/components/layouts/mobile-navigation";

export default function StorefrontLayout({ children }) {
  return (
    <div className="storefront-shell flex min-h-dvh flex-col pb-[var(--storefront-nav-clearance)]">
      <CustomerHeader />
      <div className="flex-1">{children}</div>
      <CustomerFooter />
      <MobileNavigation />
    </div>
  );
}
