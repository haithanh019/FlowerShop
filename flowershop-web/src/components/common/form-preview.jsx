"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import Textarea from "@/components/ui/textarea";
import FormField from "@/components/forms/form-field";

// Temporary design-system fixture. No business action, persistence or API request.
export default function FormPreview() {
  const [errors, setErrors] = useState({});
  const [accepted, setAccepted] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const nextErrors = {};
    if (!String(values.get("name") ?? "").trim()) nextErrors.name = "Vui lòng nhập tên.";
    if (!values.get("occasion")) nextErrors.occasion = "Vui lòng chọn dịp tặng hoa.";
    setErrors(nextErrors);
    setAccepted(Object.keys(nextErrors).length === 0);
  }

  function handleReset() {
    setErrors({});
    setAccepted(false);
  }

  return (
    <div
      role="region"
      aria-labelledby="form-preview-heading"
      className="mt-6 rounded-panel border border-border bg-surface p-6 shadow-panel sm:p-10"
    >
      <h2 id="form-preview-heading" className="font-display text-2xl font-semibold text-primary">
        Mẫu thành phần giao diện
      </h2>
      <p className="mt-2 text-sm text-muted">Chỉ minh họa Design System, không gửi dữ liệu.</p>
      <form className="mt-6 grid gap-5" noValidate onSubmit={handleSubmit} onReset={handleReset}>
        <FormField
          id="preview-name"
          label="Tên"
          required
          error={errors.name}
          description="Nhập tên người nhận hoa."
        >
          {(field) => <Input {...field} name="name" placeholder="Nguyễn Văn A" />}
        </FormField>
        <FormField id="preview-occasion" label="Dịp tặng hoa" required error={errors.occasion}>
          {(field) => (
            <Select {...field} name="occasion" defaultValue="">
              <option value="" disabled>
                Chọn dịp
              </option>
              <option value="birthday">Sinh nhật</option>
              <option value="thank-you">Cảm ơn</option>
            </Select>
          )}
        </FormField>
        <FormField id="preview-note" label="Lời nhắn">
          {(field) => (
            <Textarea {...field} name="note" placeholder="Viết lời chúc..." maxLength={500} />
          )}
        </FormField>
        <div className="flex flex-wrap gap-3">
          <Button type="submit">Kiểm tra mẫu</Button>
          <Button type="reset" variant="secondary">
            Làm mới
          </Button>
        </div>
        {accepted && (
          <p role="status" className="text-sm font-medium text-success">
            Dữ liệu hợp lệ (chỉ minh họa).
          </p>
        )}
      </form>
      <div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-6">
        <Button disabled>Không khả dụng</Button>
        <Button loading variant="secondary">
          Đang xử lý
        </Button>
      </div>
    </div>
  );
}
