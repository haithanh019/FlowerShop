import AdminHeader from "@/components/layouts/admin-header";
import AdminSidebar from "@/components/layouts/admin-sidebar";

export const metadata = {
  title: {
    default: "Quản trị FlowerShop",
    template: "%s | Quản trị FlowerShop",
  },
  robots: { index: false, follow: false },
};

// Presentation only. Each protected page calls requireRouteRole before rendering.
export default function AdminLayout({ children }) {
  return (
    <div className="min-h-dvh bg-background">
      <AdminHeader />
      <div className="mx-auto grid max-w-content items-start gap-4 px-4 py-6 sm:px-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10 lg:py-10">
        <AdminSidebar />
        <main id="admin-main-content" tabIndex={-1} className="min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
