"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import FormError from "@/components/forms/form-error";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import Textarea from "@/components/ui/textarea";
import { setFormErrors } from "@/lib/ui/form-errors";

// Same limits as SendChatMessageDto.
const schema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tin nhắn.")
    .max(1000, "Tin nhắn không được vượt quá 1000 ký tự."),
});

// draft is the text to start with; onDraft gets every change, and an empty text after sending.
export default function MessageForm({ onSend, draft, onDraft }) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { content: draft } });

  async function submit({ content }) {
    if (isSubmitting) return;
    try {
      await onSend(content);
      reset({ content: "" });
      onDraft("");
    } catch (error) {
      setFormErrors(setError, error, ["content"]);
    }
    setFocus("content");
  }

  // Enter sends, Shift+Enter starts a new line. Vietnamese input methods also use Enter.
  function sendOnEnter(event) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form.requestSubmit();
  }

  return (
    <form
      noValidate
      onSubmit={(event) => handleSubmit(submit)(event)}
      className="grid gap-3 border-t border-border p-3 sm:p-4"
    >
      <div className="flex items-end gap-3">
        <FormField
          label="Nội dung tin nhắn"
          hideLabel
          className="flex-1"
          error={errors.content?.message}
        >
          {(field) => (
            <Textarea
              {...register("content", { onChange: (event) => onDraft(event.target.value) })}
              {...field}
              rows={2}
              placeholder="Nhập tin nhắn..."
              className="field-sizing-content max-h-32 min-h-11 resize-none!"
              readOnly={isSubmitting}
              onKeyDown={sendOnEnter}
            />
          )}
        </FormField>
        <Button type="submit" loading={isSubmitting}>
          Gửi
        </Button>
      </div>
      <FormError error={errors.root?.server} />
    </form>
  );
}
