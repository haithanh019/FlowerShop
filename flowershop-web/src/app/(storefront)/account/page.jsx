import RoutePlaceholder from "@/components/layouts/route-placeholder";

export const metadata = { title: "Tài khoản", robots: { index: false, follow: false } };

// No private data or actions until server route guards and profile features are added.
export default function AccountPage() {
  return <RoutePlaceholder title="Tài khoản" />;
}
