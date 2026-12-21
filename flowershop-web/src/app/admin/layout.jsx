import AdminHeader from "@/components/layouts/admin-header";
import AdminSidebar from "@/components/layouts/admin-sidebar";
import { SITE } from "@/constants/site";

export const metadata = {
  title: {
    default: `Quản trị ${SITE.name}`,
    template: `%s | Quản trị ${SITE.name}`,
  },
  robots: { index: false, follow: false },
};

// Presentation only. Each protected page calls requireRouteRole before rendering.
export default function AdminLayout({ children }) {
  return (
    <div className="min-h-dvh bg-background pb-20">
      <AdminHeader />
      <div className="mx-auto grid max-w-content items-start gap-3 px-2 py-4 sm:gap-4 sm:px-6 sm:py-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <AdminSidebar />
        <main id="admin-main-content" tabIndex={-1} className="min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
