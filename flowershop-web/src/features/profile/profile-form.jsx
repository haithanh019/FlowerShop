"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import QueryState from "@/components/common/query-state";
import FormError from "@/components/forms/form-error";
import FormField from "@/components/forms/form-field";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { requestAccountAction } from "@/features/auth/account-client";
import { profileSchema } from "@/features/profile/profile.schema";
import {
  useProfile,
  useResendVerification,
  useUpdateProfile,
} from "@/features/profile/use-profile";
import { getSafeErrorMessage, setFormErrors } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";
import { formatDate } from "@/utils/date-time";

const toFormValues = ({ fullName, phoneNumber }) => ({ fullName, phoneNumber: phoneNumber ?? "" });

// Vietnamese names end with the given name: "Hoàng Hải Thành" becomes "HT".
function getInitials(fullName) {
  const words = fullName.trim().split(/\s+/);
  return [words[0], words.length > 1 ? words.at(-1) : ""]
    .map((word) => [...word][0] ?? "")
    .join("")
    .toUpperCase();
}

function ProfileSummary({ profile }) {
  return (
    <div className="flex items-center gap-4 rounded-control bg-blush/60 p-4">
      <span
        aria-hidden="true"
        className="grid size-14 shrink-0 place-items-center rounded-full bg-primary font-display text-xl font-semibold text-on-primary sm:size-16 sm:text-2xl"
      >
        {getInitials(profile.fullName)}
      </span>
      <div className="min-w-0">
        <p className="text-lg font-semibold wrap-anywhere text-foreground">{profile.fullName}</p>
        <p className="text-sm text-muted">Khách hàng từ {formatDate(profile.createdAt)}</p>
      </div>
    </div>
  );
}

// One line of the account that is changed by mail and not in the form.
function AccountRow({ title, children, action, mutation, sentMessage }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4">
      <div className="min-w-0 flex-1 basis-56 text-sm">
        <h3 className="font-semibold text-foreground">{title}</h3>
        <div className="mt-1 text-muted">{children}</div>
      </div>
      {action && (
        <Button
          variant="secondary"
          size="sm"
          loading={mutation.isPending}
          disabled={mutation.isSuccess}
          onClick={() =>
            mutation.mutate(undefined, {
              onSuccess: () => notify("success", sentMessage),
              onError: (error) => notify("error", getSafeErrorMessage(error)),
            })
          }
        >
          {mutation.isSuccess ? "Đã gửi mail" : action}
        </Button>
      )}
    </div>
  );
}

function SignInSettings({ accountId, profile }) {
  const verification = useResendVerification(accountId);
  const password = useMutation({
    mutationFn: () => requestAccountAction("forgot-password", { email: profile.email }),
  });
  return (
    <section aria-labelledby="sign-in-title" className="border-t border-border pt-5">
      <h2 id="sign-in-title" className="font-display text-xl font-semibold text-foreground">
        Đăng nhập và bảo mật
      </h2>
      <div className="divide-y divide-border">
        <AccountRow
          title="Email"
          action={!profile.isEmailVerified && "Gửi lại mail xác minh"}
          mutation={verification}
          sentMessage="Đã gửi mail xác minh. Hãy kiểm tra hộp thư."
        >
          <p className="flex flex-wrap items-center gap-2">
            <span className="wrap-anywhere text-foreground">{profile.email}</span>
            <Badge variant={profile.isEmailVerified ? "success" : "warning"}>
              {profile.isEmailVerified ? "Đã xác minh" : "Chưa xác minh"}
            </Badge>
          </p>
          <p className="mt-1">
            {profile.isEmailVerified
              ? "Dùng để đăng nhập và nhận tin về đơn hàng. Không thể thay đổi."
              : "Bạn vẫn có thể mua hàng. Hãy xác minh để chắc chắn nhận được tin về đơn hàng."}
          </p>
        </AccountRow>
        <AccountRow
          title="Mật khẩu"
          action="Đổi mật khẩu"
          mutation={password}
          sentMessage="Đã gửi mail đổi mật khẩu. Hãy kiểm tra hộp thư."
        >
          Shop gửi liên kết đổi mật khẩu tới email của bạn.
        </AccountRow>
      </div>
    </section>
  );
}

function ProfileFields({ accountId, profile }) {
  const { mutateAsync } = useUpdateProfile(accountId);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({ resolver: zodResolver(profileSchema), defaultValues: toFormValues(profile) });

  async function submit(values) {
    if (isSubmitting) return;
    try {
      reset(toFormValues(await mutateAsync(values)));
      notify("success", "Đã lưu thông tin tài khoản.");
    } catch (error) {
      setFormErrors(setError, error, ["fullName", "phoneNumber"]);
    }
  }

  return (
    <form noValidate onSubmit={(event) => handleSubmit(submit)(event)}>
      <fieldset disabled={isSubmitting} className="grid min-w-0 items-start gap-5 sm:grid-cols-2">
        <legend className="sr-only">Thông tin cá nhân</legend>
        <FormField label="Họ và tên" required error={errors.fullName?.message}>
          {(field) => <Input {...register("fullName")} {...field} autoComplete="name" />}
        </FormField>
        <FormField
          label="Số điện thoại"
          description="Để shop gọi khi giao hàng. Không bắt buộc."
          error={errors.phoneNumber?.message}
        >
          {(field) => (
            <Input
              {...register("phoneNumber")}
              {...field}
              type="tel"
              autoComplete="tel"
              placeholder="0912 345 678"
            />
          )}
        </FormField>
        <div className="grid gap-4 sm:col-span-2">
          <FormError error={errors.root?.server} />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
              Lưu thay đổi
            </Button>
            {isDirty && (
              <Button variant="ghost" onClick={() => reset()}>
                Hoàn tác
              </Button>
            )}
          </div>
        </div>
      </fieldset>
    </form>
  );
}

export default function ProfileForm({ accountId }) {
  const query = useProfile(accountId);
  return (
    <QueryState query={query} label="Đang tải thông tin tài khoản...">
      {(profile) => (
        <div className="grid gap-5">
          <ProfileSummary profile={profile} />
          <ProfileFields accountId={accountId} profile={profile} />
          <SignInSettings accountId={accountId} profile={profile} />
        </div>
      )}
    </QueryState>
  );
}
