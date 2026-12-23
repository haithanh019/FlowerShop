"use client";

import { useState } from "react";
import Link from "next/link";
import ConfirmAction from "@/components/common/confirm-action";
import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import Button from "@/components/ui/button";
import RowList from "@/components/ui/row-list";
import CategoryForm from "@/features/admin-categories/category-form";
import {
  useRemoveCategory,
  useSaveCategory,
} from "@/features/admin-categories/use-admin-categories";
import { CATEGORY_PAGE_SIZE } from "@/features/categories/category-service";
import { useCategories } from "@/features/categories/use-categories";
import { notify } from "@/lib/ui/notify";
import { buildListHref } from "@/utils/list-href";

const PATH = "/admin/categories";

export default function AdminCategoryList({ accountId, page }) {
  // Categories have no private fields, so the public list is also the admin list.
  const query = useCategories({ page });
  const save = useSaveCategory(accountId);
  const remove = useRemoveCategory(accountId);
  // "new", a category id, or null.
  const [editing, setEditing] = useState(null);

  async function handleSave(id, values) {
    await save.mutateAsync({ id, values });
    setEditing(null);
    notify("success", "Đã lưu danh mục.");
  }

  function renderCategory(category) {
    const { id, name, slug, description } = category;
    return (
      <li key={id} className="lg:py-3!">
        {editing === id ? (
          <CategoryForm
            category={category}
            onSubmit={(values) => handleSave(id, values)}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 basis-60">
              <h2 className="font-semibold wrap-break-word text-foreground">{name}</h2>
              <Link
                href={`/categories/${encodeURIComponent(slug)}`}
                prefetch={false}
                className="text-sm wrap-anywhere text-muted underline"
              >
                /categories/{slug}
              </Link>
              {description && (
                <p className="mt-1 text-sm wrap-break-word text-muted">{description}</p>
              )}
            </div>
            <div role="group" aria-label={`Thao tác với ${name}`} className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={editing !== null}
                onClick={() => setEditing(id)}
              >
                Sửa
              </Button>
              <ConfirmAction
                label="Xóa"
                variant="danger"
                size="sm"
                disabled={editing !== null}
                title={`Xóa danh mục ${name}?`}
                description="Chỉ xóa được danh mục không còn sản phẩm. Danh mục đã xóa không thể khôi phục."
                confirmLabel="Xóa danh mục"
                successMessage="Đã xóa danh mục."
                onConfirm={() => remove.mutateAsync(id)}
              />
            </div>
          </div>
        )}
      </li>
    );
  }

  return (
    <>
      <div className="mb-6">
        {editing === "new" ? (
          <div className="rounded-panel border border-border bg-surface p-4 sm:p-6">
            <CategoryForm
              onSubmit={(values) => handleSave(undefined, values)}
              onCancel={() => setEditing(null)}
            />
          </div>
        ) : (
          <Button disabled={editing !== null} onClick={() => setEditing("new")}>
            Thêm danh mục
          </Button>
        )}
      </div>
      <QueryState query={query} label="Đang tải danh mục...">
        {({ items, totalCount }) =>
          items.length ? (
            <>
              <RowList>{items.map(renderCategory)}</RowList>
              <Pager
                label="Phân trang danh mục"
                page={page}
                totalPages={Math.ceil(totalCount / CATEGORY_PAGE_SIZE)}
                hrefFor={(target) => buildListHref(PATH, { page: target })}
              />
            </>
          ) : (
            <EmptyState title="Chưa có danh mục" description={null} />
          )
        }
      </QueryState>
    </>
  );
}
