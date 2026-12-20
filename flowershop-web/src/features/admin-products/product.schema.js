import { z } from "zod";
import {
  blankToNull,
  optionalAmount,
  optionalCount,
  positive,
  requiredText,
  slugText,
} from "@/lib/ui/form-fields";

// Same limits as ProductUpsertDto. Stock is set once here; later changes go through the stock form.
const productSchema = z.object({
  name: requiredText(200, "Vui lòng nhập tên sản phẩm."),
  slug: slugText(250),
  description: blankToNull(4000, "Mô tả không được vượt quá 4000 ký tự."),
  price: optionalAmount().refine(positive, "Vui lòng nhập giá lớn hơn 0."),
  categoryId: z.string().min(1, "Vui lòng chọn danh mục."),
  isActive: z.boolean(),
});

const newProductSchema = productSchema.extend({
  stockQuantity: optionalCount().transform((value) => value ?? 0),
});

export const getProductSchema = (product) => (product ? productSchema : newProductSchema);

export const PRODUCT_FIELDS = Object.freeze(Object.keys(newProductSchema.shape));

export function toProductFormValues(product) {
  return {
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    description: product?.description ?? "",
    price: String(product?.price ?? ""),
    categoryId: product?.categoryId ?? "",
    isActive: product?.isActive ?? false,
    ...(!product && { stockQuantity: "" }),
  };
}

export const stockSchema = z.object({
  quantity: optionalCount().refine(positive, "Vui lòng nhập số lượng lớn hơn 0."),
});
