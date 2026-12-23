"use client";

import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import FilterForm from "@/components/forms/filter-form";
import FormField from "@/components/forms/form-field";
import Badge from "@/components/ui/badge";
import Input from "@/components/ui/input";
import RowList from "@/components/ui/row-list";
import Select from "@/components/ui/select";
import { useAdminProducts } from "@/features/admin-products/use-admin-products";
import { useAllCategories } from "@/features/categories/use-categories";
import ProductPhoto from "@/features/products/product-photo";
import { PRODUCT_PAGE_SIZE } from "@/features/products/product-service";
import { formatCurrency } from "@/utils/currency";
import { buildListHref } from "@/utils/list-href";

const PATH = "/admin/products";

export default function AdminProductList({ accountId, page, ...filters }) {
  const { search, active, category } = filters;
  const query = useAdminProducts(accountId, { search, active, categoryId: category, page });
  const categories = useAllCategories();

  return (
    <>
      <FilterForm path={PATH} filters={filters}>
        <FormField label="Tên sản phẩm">
          {(field) => <Input name="search" defaultValue={search} maxLength={200} {...field} />}
        </FormField>
        <FormField label="Danh mục">
          {(field) => (
            <Select
              // Remount once options arrive so the native select can show the filter.
              key={String(categories.isSuccess)}
              name="category"
              defaultValue={category ?? ""}
              {...field}
            >
              <option value="">Tất cả</option>
              {categories.data?.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label="Trạng thái">
          {(field) => (
            <Select name="active" defaultValue={String(active ?? "")} {...field}>
              <option value="">Tất cả</option>
              <option value="true">Đang bán</option>
              <option value="false">Ngừng bán</option>
            </Select>
          )}
        </FormField>
      </FilterForm>
      <QueryState query={query} label="Đang tải sản phẩm...">
        {({ items, totalCount }) =>
          items.length ? (
            <>
              <RowList>
                {items.map((product) => (
                  <li
                    key={product.id}
                    className="group relative flex items-center gap-4 text-sm hover:bg-subtle lg:py-2!"
                  >
                    <div className="w-14 shrink-0 lg:w-10">
                      <ProductPhoto productId={product.id} sizes="5rem" />
                    </div>
                    <div className="grid min-w-0 flex-1 grid-cols-2 items-center gap-x-4 gap-y-1 lg:grid-cols-[minmax(0,1fr)_8rem_7rem_6rem]">
                      <h2 className="min-w-0 text-base font-semibold wrap-break-word text-foreground max-lg:col-span-2 lg:text-sm">
                        <Link
                          href={`${PATH}/${product.id}`}
                          prefetch={false}
                          className="after:absolute after:inset-0 hover:underline"
                        >
                          {product.name}
                        </Link>
                      </h2>
                      <p className="font-semibold text-foreground lg:justify-self-end">
                        {formatCurrency(product.price)}
                      </p>
                      <p className="justify-self-end text-muted">
                        Tồn kho: {product.stockQuantity}
                      </p>
                      {(!product.isActive || product.stockQuantity === 0) && (
                        <div className="max-lg:col-span-2 lg:justify-self-end">
                          <Badge variant={product.isActive ? "danger" : "neutral"}>
                            {product.isActive ? "Hết hàng" : "Ngừng bán"}
                          </Badge>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </RowList>
              <Pager
                label="Phân trang sản phẩm"
                page={page}
                totalPages={Math.ceil(totalCount / PRODUCT_PAGE_SIZE)}
                hrefFor={(target) => buildListHref(PATH, { ...filters, page: target })}
              />
            </>
          ) : (
            <EmptyState title="Không có sản phẩm phù hợp" description={null} />
          )
        }
      </QueryState>
    </>
  );
}
