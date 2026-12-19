import { CategoryNotFound } from "@/features/catalog/catalog-not-found";

export default function CategoryNotFoundPage() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-content px-4 py-8 sm:px-6 sm:py-12"
    >
      <h1 className="sr-only">Không tìm thấy trang</h1>
      <CategoryNotFound />
    </main>
  );
}
