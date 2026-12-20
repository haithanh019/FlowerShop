import MyReviews from "@/features/reviews/my-reviews";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Đánh giá của tôi", robots: { index: false, follow: false } };

export default async function ReviewsPage() {
  const accountId = await requireRouteRole("/reviews");
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12"
    >
      <h1 className="font-display text-3xl font-semibold text-primary sm:text-4xl">
        Đánh giá của tôi
      </h1>
      <MyReviews accountId={accountId} />
    </main>
  );
}
