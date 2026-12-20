import { mapProductImages } from "@/features/products/product-image-service";
import { PRODUCT_PAGE_SIZE } from "@/features/products/product-service";
import { requestPrivateApi } from "@/lib/api/private-client";
import {
  isAmount,
  isGuid,
  isNonBlankString,
  isRecord,
  mapODataCollection,
} from "@/lib/odata/odata-dto";
import { buildODataPageQuery } from "@/lib/odata/odata-query";
import { privateQueryKey } from "@/lib/query/private-cache";

export function mapAdminProduct(value) {
  if (
    !isRecord(value) ||
    !isGuid(value.Id) ||
    !isNonBlankString(value.Name) ||
    !isNonBlankString(value.Slug) ||
    !isAmount(value.Price) ||
    !Number.isSafeInteger(value.StockQuantity) ||
    typeof value.IsActive !== "boolean" ||
    !isGuid(value.CategoryId)
  ) {
    throw new TypeError("Invalid admin product from the API");
  }
  return Object.freeze({
    id: value.Id,
    name: value.Name,
    slug: value.Slug,
    description: value.Description ?? null,
    price: value.Price,
    stockQuantity: value.StockQuantity,
    isActive: value.IsActive,
    categoryId: value.CategoryId,
  });
}

export function adminProductsKey(accountId) {
  return privateQueryKey(accountId, "admin-products");
}

export function getAdminProductsQueryOptions(accountId, { search, active, categoryId, page }) {
  const filters = [];
  if (search) filters.push({ field: "Name", operator: "contains", value: search });
  if (active !== undefined) filters.push({ field: "IsActive", operator: "eq", value: active });
  if (categoryId) filters.push({ field: "CategoryId", operator: "eq", value: categoryId });
  const query = buildODataPageQuery("adminProducts.list", {
    page,
    pageSize: PRODUCT_PAGE_SIZE,
    filters,
    orderBy: [
      { field: "CreatedAt", direction: "desc" },
      { field: "Id", direction: "asc" },
    ],
  });
  return productListOptions(accountId, query);
}

// Products for sale that soon run out, the emptiest first.
export const LOW_STOCK = 5;

export function getLowStockQueryOptions(accountId) {
  return productListOptions(
    accountId,
    buildODataPageQuery("adminProducts.list", {
      page: 1,
      pageSize: 5,
      filters: [
        { field: "IsActive", operator: "eq", value: true },
        { field: "StockQuantity", operator: "le", value: LOW_STOCK },
      ],
      orderBy: [
        { field: "StockQuantity", direction: "asc" },
        { field: "Id", direction: "asc" },
      ],
    }),
  );
}

function productListOptions(accountId, query) {
  return {
    queryKey: [...adminProductsKey(accountId), "list", query],
    queryFn: async ({ signal }) =>
      mapODataCollection(
        await requestPrivateApi("adminProducts.list", { accountId, query, signal }),
        mapAdminProduct,
        "admin product",
      ),
  };
}

export function getAdminProductQueryOptions(accountId, productId) {
  return {
    queryKey: [...adminProductsKey(accountId), "detail", productId],
    queryFn: async ({ signal }) =>
      mapAdminProduct(
        await requestPrivateApi("adminProducts.detail", {
          accountId,
          params: { key: productId },
          signal,
        }),
      ),
  };
}

export function getAdminImagesQueryOptions(accountId, productId) {
  return {
    queryKey: [...adminProductsKey(accountId), "images", productId],
    queryFn: async ({ signal }) =>
      mapProductImages(
        await requestPrivateApi("adminProducts.images", {
          accountId,
          params: { productId },
          signal,
        }),
      ),
  };
}

// Without an id the product is created. Returns the id, so that images can be added next.
export async function saveProduct(accountId, { id, values }) {
  const saved = await requestPrivateApi(id ? "adminProducts.update" : "adminProducts.create", {
    accountId,
    params: id ? { id } : undefined,
    body: values,
  });
  if (!isGuid(saved?.id)) throw new TypeError("Invalid saved product from the API");
  return saved.id;
}

// action: increaseStock or decreaseStock.
export async function changeStock(accountId, { action, id, quantity }) {
  await requestPrivateApi(`adminProducts.${action}`, {
    accountId,
    params: { id },
    body: { quantity },
  });
}

// action: uploadImage, setPrimaryImage, reorderImages or removeImage.
export async function changeImages(accountId, { action, productId, imageId, body }) {
  await requestPrivateApi(`adminProducts.${action}`, {
    accountId,
    params: { productId, ...(imageId && { imageId }) },
    body,
  });
}
