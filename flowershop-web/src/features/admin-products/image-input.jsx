import Input from "@/components/ui/input";
import { notify } from "@/lib/ui/notify";

// Same limits as ProductImageService, which also checks the content of the file.
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const isUsable = ({ type, size }) => IMAGE_TYPES.includes(type) && size <= MAX_IMAGE_BYTES;

export const IMAGE_HINT = "JPG, PNG hoặc WebP, tối đa 5 MB.";

// onFiles gets the usable files only.
export default function ImageInput({ onFiles, ...props }) {
  function handleChange(event) {
    const input = event.currentTarget;
    const files = [...input.files];
    const usable = files.filter(isUsable);
    if (usable.length < files.length) notify("error", `Chỉ nhận ảnh ${IMAGE_HINT}`);
    if (usable.length) onFiles(usable);
    // Allows choosing the same file again.
    input.value = "";
  }

  return (
    <Input
      {...props}
      type="file"
      accept={IMAGE_TYPES.join(",")}
      onChange={handleChange}
      className="file:mr-3 file:rounded-full file:border-0 file:bg-blush file:px-4 file:py-1 file:text-sm file:font-semibold file:text-primary"
    />
  );
}
