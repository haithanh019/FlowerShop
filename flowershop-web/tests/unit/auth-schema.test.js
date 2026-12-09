// @vitest-environment node
import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/features/auth/auth.schema";

const valid = {
  fullName: "Nguyễn Văn A",
  email: "customer@example.com",
  password: " FlowerShop#2026 ",
  confirmPassword: " FlowerShop#2026 ",
};

function expectInvalid(schema, input, field) {
  const result = schema.safeParse(input);
  expect(result.success).toBe(false);
  if (field) expect(result.error.issues.some((issue) => issue.path[0] === field)).toBe(true);
}

describe("auth schemas", () => {
  it("normalizes name and email without changing passwords", () => {
    expect(
      registerSchema.parse({
        ...valid,
        fullName: "  Nguyễn Văn A  ",
        email: " CUSTOMER@EXAMPLE.COM ",
      }),
    ).toEqual(valid);
  });
  it.each(["", " ", "A", " A ", "A".repeat(151)])("rejects invalid name %s", (fullName) => {
    expectInvalid(registerSchema, { ...valid, fullName }, "fullName");
  });
  it.each([
    "",
    " ",
    "invalid-email",
    "@example.com",
    "a@",
    "a@@b",
    "a\nb@c",
    `${"a".repeat(255)}@b`,
  ])("rejects invalid email %s", (email) => {
    expectInvalid(loginSchema, { email, password: "a" }, "email");
    expectInvalid(registerSchema, { ...valid, email }, "email");
  });
  it("accepts trimmed name and email limits and single-label email domain", () => {
    const email = `${"a".repeat(254)}@b`;
    expect(
      registerSchema.safeParse({ ...valid, fullName: ` ${"A".repeat(150)} `, email: ` ${email} ` })
        .success,
    ).toBe(true);
  });
  it.each(["", " ".repeat(8), "1234567", "x".repeat(129)])(
    "rejects invalid registration password",
    (password) => {
      expectInvalid(registerSchema, { ...valid, password, confirmPassword: password }, "password");
    },
  );
  it.each([8, 128])("accepts registration password length %s", (length) => {
    const password = "x".repeat(length);
    expect(
      registerSchema.safeParse({ ...valid, password, confirmPassword: password }).success,
    ).toBe(true);
  });
  it("rejects missing or mismatched confirmation", () => {
    expectInvalid(registerSchema, { ...valid, confirmPassword: "" }, "confirmPassword");
    expectInvalid(
      registerSchema,
      { ...valid, confirmPassword: valid.password.trim() },
      "confirmPassword",
    );
    expectInvalid(registerSchema, { ...valid, confirmPassword: undefined }, "confirmPassword");
  });
  it("does not impose registration length limits on login", () => {
    for (const password of ["a", "x".repeat(129), " x "]) {
      expect(loginSchema.parse({ email: valid.email, password }).password).toBe(password);
    }
  });
  it("rejects whitespace-only and non-string login passwords", () => {
    for (const password of ["", " \t\n", null, 123, undefined]) {
      expectInvalid(loginSchema, { email: valid.email, password }, "password");
    }
  });
  it("rejects additional client-controlled fields and non-object input", () => {
    for (const extra of [{ role: 1 }, { isActive: true }, { userId: "fake" }]) {
      expectInvalid(registerSchema, { ...valid, ...extra });
    }
    expectInvalid(loginSchema, { email: valid.email, password: "x", role: "Admin" });
    expectInvalid(registerSchema, null);
  });
});
