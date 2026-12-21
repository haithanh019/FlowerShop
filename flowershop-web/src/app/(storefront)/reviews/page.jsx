import AccountShell from "@/components/layouts/account-shell";
import PageTitle from "@/components/ui/page-title";
import MyReviews from "@/features/reviews/my-reviews";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Đánh giá của tôi", robots: { index: false, follow: false } };

export default async function ReviewsPage() {
  const accountId = await requireRouteRole("/reviews");
  return (
    <AccountShell current="/reviews">
      <PageTitle className="px-2 sm:px-0">Đánh giá của tôi</PageTitle>
      <MyReviews accountId={accountId} />
    </AccountShell>
  );
}
