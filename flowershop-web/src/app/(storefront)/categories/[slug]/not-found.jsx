import { CategoryNotFound } from "@/features/catalog/catalog-not-found";

export default function CategoryNotFoundPage() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-content px-2 py-4 sm:px-6 sm:py-6"
    >
      <h1 className="sr-only">Không tìm thấy trang</h1>
      <CategoryNotFound />
    </main>
  );
}
