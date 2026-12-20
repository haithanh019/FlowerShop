"use client";

import { useState } from "react";
import Image from "next/image";
import ConfirmAction from "@/components/common/confirm-action";
import QueryState from "@/components/common/query-state";
import FormField from "@/components/forms/form-field";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { useAdminImages, useChangeImages } from "@/features/admin-products/use-admin-products";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";

// Same limits as ProductImageService, which also checks the content of the file.
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function ImageManager({ accountId, productId }) {
  const query = useAdminImages(accountId, productId);
  const { mutateAsync } = useChangeImages(accountId);
  const [busy, setBusy] = useState(false);

  async function change(input, message) {
    setBusy(true);
    try {
      await mutateAsync({ productId, ...input });
      notify("success", message);
    } catch (error) {
      notify("error", getSafeErrorMessage(error));
    }
    setBusy(false);
  }

  async function handleUpload(event) {
    const input = event.currentTarget;
    const file = input.files[0];
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
      notify("error", "Chỉ nhận ảnh JPG, PNG hoặc WebP, tối đa 5 MB.");
    } else {
      const body = new FormData();
      body.set("file", file);
      await change({ action: "uploadImage", body }, "Đã thêm hình ảnh.");
    }
    // Allows choosing the same file again.
    input.value = "";
  }

  // The Backend expects every image id, in the new order.
  function moveForward(images, index) {
    const imageIds = images.map(({ id }) => id);
    [imageIds[index - 1], imageIds[index]] = [imageIds[index], imageIds[index - 1]];
    return change({ action: "reorderImages", body: { imageIds } }, "Đã đổi thứ tự.");
  }

  function renderImage(image, index, images) {
    const { id, url, isPrimary } = image;
    return (
      <li
        key={id}
        aria-label={`Ảnh ${index + 1}`}
        className="grid content-start gap-3 rounded-control border border-border p-3"
      >
        {/* unoptimized: the image host already serves the file. */}
        <Image
          src={url}
          alt={`Ảnh ${index + 1}`}
          width={320}
          height={320}
          unoptimized
          className="aspect-square w-full rounded-control bg-background object-contain"
        />
        <div className="flex flex-wrap items-center gap-2">
          {isPrimary ? (
            <Badge variant="success">Ảnh chính</Badge>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void change({ action: "setPrimaryImage", imageId: id }, "Đã đổi ảnh chính.")
              }
            >
              Đặt làm ảnh chính
            </Button>
          )}
          {index > 0 && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => void moveForward(images, index)}
            >
              Lên trước
            </Button>
          )}
          <ConfirmAction
            label="Xóa"
            ariaLabel={`Xóa ảnh ${index + 1}`}
            variant="danger"
            size="sm"
            disabled={busy}
            title="Xóa hình ảnh?"
            description="Hình ảnh đã xóa không thể khôi phục."
            confirmLabel="Xóa hình ảnh"
            successMessage="Đã xóa hình ảnh."
            onConfirm={() => mutateAsync({ action: "removeImage", productId, imageId: id })}
          />
        </div>
      </li>
    );
  }

  return (
    <div className="grid gap-5">
      <FormField
        label="Thêm hình ảnh"
        description={busy ? "Đang lưu thay đổi..." : "JPG, PNG hoặc WebP, tối đa 5 MB."}
      >
        {(field) => (
          <Input
            {...field}
            type="file"
            className="file:mr-3 file:rounded-full file:border-0 file:bg-blush file:px-4 file:py-1 file:text-sm file:font-semibold file:text-primary"
            accept={IMAGE_TYPES.join(",")}
            disabled={busy}
            onChange={(event) => void handleUpload(event)}
          />
        )}
      </FormField>
      <QueryState query={query} label="Đang tải hình ảnh...">
        {(images) =>
          images.length ? (
            <ul className="grid gap-4 sm:grid-cols-2">{images.map(renderImage)}</ul>
          ) : (
            <p className="text-sm text-muted">Chưa có hình ảnh.</p>
          )
        }
      </QueryState>
    </div>
  );
}
