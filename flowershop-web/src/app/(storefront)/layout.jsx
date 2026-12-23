import ContactButtons from "@/components/layouts/contact-buttons";
import CustomerFooter from "@/components/layouts/customer-footer";
import CustomerHeader from "@/components/layouts/customer-header";
import MobileNavigation from "@/components/layouts/mobile-navigation";
import QuickLinks from "@/components/layouts/quick-links";

export default function StorefrontLayout({ children }) {
  return (
    <div className="storefront-shell flex min-h-dvh flex-col pb-(--storefront-nav-clearance)">
      <CustomerHeader />
      {/* The footer starts below the first screen, so it never jumps while a page loads. */}
      <div className="min-h-[calc(100dvh-3.5rem)] flex-1">{children}</div>
      <CustomerFooter />
      <MobileNavigation />
      <QuickLinks />
      <ContactButtons />
    </div>
  );
}
