"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import ImageInput, { IMAGE_HINT } from "@/features/admin-products/image-input";
import ProductForm from "@/features/admin-products/product-form";
import { useChangeImages } from "@/features/admin-products/use-admin-products";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";

// As a data: address, because the content policy of the site allows no blob: pictures.
function readPicture(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ file, url: reader.result });
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// The pictures wait here until the product exists, then follow it one after the other.
export default function NewProduct({ accountId }) {
  const router = useRouter();
  const { mutateAsync } = useChangeImages(accountId);
  const [pictures, setPictures] = useState([]);

  async function addFiles(files) {
    try {
      const added = await Promise.all(files.map(readPicture));
      setPictures((current) => [...current, ...added]);
    } catch {
      notify("error", "Không đọc được hình ảnh này. Hãy chọn ảnh khác.");
    }
  }

  async function handleSaved(productId) {
    try {
      for (const { file } of pictures) {
        const body = new FormData();
        body.set("file", file);
        await mutateAsync({ action: "uploadImage", productId, body });
      }
    } catch (error) {
      notify("error", "Sản phẩm đã lưu nhưng còn ảnh chưa tải lên được", {
        description: `${getSafeErrorMessage(error)} Bạn có thể thêm ảnh ở trang này.`,
      });
    }
    router.replace(`/admin/products/${productId}`);
  }

  return (
    <ProductForm accountId={accountId} onSaved={handleSaved}>
      <div className="grid gap-3 sm:col-span-2">
        <FormField
          label="Hình ảnh"
          description={`${IMAGE_HINT} Ảnh đầu tiên hiện ở danh sách sản phẩm.`}
        >
          {(field) => <ImageInput {...field} multiple onFiles={(files) => void addFiles(files)} />}
        </FormField>
        {pictures.length > 0 && (
          <ul aria-label="Ảnh đã chọn" className="flex flex-wrap gap-3">
            {pictures.map((picture, index) => (
              <li key={picture.url.length + picture.file.name + index} className="grid w-24 gap-1">
                <Image
                  src={picture.url}
                  alt={`Ảnh ${index + 1}`}
                  width={96}
                  height={120}
                  unoptimized
                  className="aspect-4/5 w-full rounded-control bg-subtle object-cover"
                />
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Bỏ ảnh ${index + 1}`}
                  onClick={() => setPictures((current) => current.filter((it) => it !== picture))}
                >
                  Bỏ
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ProductForm>
  );
}
