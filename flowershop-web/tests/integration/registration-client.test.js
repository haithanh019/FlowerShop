// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { requestRegistration } from "@/features/auth/register-client";

const input = {
  fullName: "Nguyen Van A",
  email: "a@example.com",
  password: "Example123",
  confirmPassword: "Example123",
};

describe("registration client", () => {
  it("sends one same-origin JSON POST without cookies", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ registered: true }, { status: 201 }));
    await expect(requestRegistration(input, {}, { fetchImpl })).resolves.toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("/api/auth/register");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    expect(init.cache).toBe("no-store");
    expect(JSON.parse(init.body)).toEqual(input);
  });
  it("maps duplicate email to ApiError", async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({ status: 409, code: "EMAIL_ALREADY_REGISTERED" }, { status: 409 }),
    );
    await expect(requestRegistration(input, {}, { fetchImpl })).rejects.toMatchObject({
      status: 409,
      code: "EMAIL_ALREADY_REGISTERED",
    });
  });
  it("rejects malformed successful response", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ accessToken: "secret" }, { status: 201 }));
    await expect(requestRegistration(input, {}, { fetchImpl })).rejects.toMatchObject({
      code: "INVALID_JSON_RESPONSE",
    });
  });
  it("does not retry a network failure", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("private details"));
    await expect(requestRegistration(input, {}, { fetchImpl })).rejects.toMatchObject({
      code: "NETWORK_ERROR",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
