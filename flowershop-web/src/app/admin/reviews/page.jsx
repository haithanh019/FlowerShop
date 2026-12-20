import AdminPage from "@/components/layouts/admin-page";
import { REVIEW_STATUS } from "@/constants/enums";
import AdminReviewList from "@/features/admin-reviews/admin-review-list";
import { requireRouteRole } from "@/lib/auth/server-route-guard";
import { parseChoice } from "@/utils/list-href";
import { parsePage } from "@/utils/pagination";

export const metadata = { title: "Quản lý đánh giá" };

export default async function AdminReviewsPage({ searchParams }) {
  const accountId = await requireRouteRole("/admin/reviews");
  const { status, rating, page } = await searchParams;
  return (
    <AdminPage title="Quản lý đánh giá">
      <AdminReviewList
        accountId={accountId}
        status={parseChoice(status, REVIEW_STATUS)}
        rating={parseChoice(rating, [1, 2, 3, 4, 5])}
        page={parsePage(page)}
      />
    </AdminPage>
  );
}
