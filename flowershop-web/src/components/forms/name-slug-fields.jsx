import FormField from "@/components/forms/form-field";
import Input from "@/components/ui/input";
import { slugify } from "@/utils/text";

// The link is suggested from the name once, and only while it is still empty.
export default function NameSlugFields({ form, nameLabel, path }) {
  const { register, getValues, setValue, formState } = form;
  const { errors } = formState;

  function suggestSlug() {
    if (!getValues("slug").trim()) {
      setValue("slug", slugify(getValues("name")), { shouldValidate: formState.isSubmitted });
    }
  }

  return (
    <>
      <FormField label={nameLabel} required error={errors.name?.message}>
        {(field) => <Input {...register("name", { onBlur: suggestSlug })} {...field} />}
      </FormField>
      <FormField
        label="Đường dẫn"
        required
        description={`Địa chỉ trang: ${path}/… Đổi đường dẫn thì liên kết cũ không còn dùng được.`}
        error={errors.slug?.message}
      >
        {(field) => <Input {...register("slug")} {...field} autoCapitalize="none" />}
      </FormField>
    </>
  );
}
