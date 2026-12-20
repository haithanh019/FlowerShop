// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseDeploymentEnv, parseServerEnv } from "@/lib/config/env-validation";

function parse(value, mode = "development") {
  return parseServerEnv({ BACKEND_API_URL: value, NODE_ENV: mode });
}

describe("Deployment environment", () => {
  const env = {
    NODE_ENV: "production",
    BACKEND_API_URL: "https://api.example.com",
    AUTH_APP_ORIGIN: "https://shop.example.com",
  };
  it("accepts a complete configuration", () => {
    expect(parseDeploymentEnv(env)).toEqual({
      backendApiUrl: "https://api.example.com",
      appOrigin: "https://shop.example.com",
    });
  });
  it.each([
    [{ AUTH_APP_ORIGIN: undefined }, "AUTH_APP_ORIGIN"],
    [{ AUTH_APP_ORIGIN: "https://shop.example.com/" }, "AUTH_APP_ORIGIN"],
    [{ AUTH_APP_ORIGIN: "http://shop.example.com" }, "HTTPS"],
    [{ FLOWERSHOP_UI_PREVIEW: "1" }, "FLOWERSHOP_UI_PREVIEW"],
    [{ BACKEND_API_URL: "http://api.example.com" }, "BACKEND_API_URL"],
  ])("rejects %j", (change, message) => {
    expect(() => parseDeploymentEnv({ ...env, ...change })).toThrow(message);
  });
});

describe("Server environment configuration", () => {
  it("accepts the backend HTTPS development origin", () => {
    expect(parse("https://localhost:7221")).toEqual({
      backendApiUrl: "https://localhost:7221",
    });
  });

  it("normalizes an HTTPS origin without a trailing slash", () => {
    expect(parse("https://API.Example.com:443/", "production").backendApiUrl).toBe(
      "https://api.example.com",
    );
  });

  it("returns immutable configuration", () => {
    expect(Object.isFrozen(parse("https://localhost:7221"))).toBe(true);
  });

  it.each([undefined, "", "   "])("rejects a missing or blank origin (%s)", (value) => {
    expect(() => parse(value)).toThrow("BACKEND_API_URL is required.");
  });

  it.each([
    "localhost:7221",
    "ftp://localhost:7221",
    "https://localhost:invalid",
    "https://localhost:0",
    "https://localhost:7221/api",
    "https://localhost:7221/a/..",
    "https://localhost:7221?",
    "https://localhost:7221#fragment",
    "https://user:password@localhost:7221",
    "https://localhost:7221\\api",
    " https://localhost:7221",
  ])("rejects a malformed or non-origin URL (%s)", (value) => {
    expect(() => parse(value)).toThrow("BACKEND_API_URL must be an HTTP(S) origin");
  });

  it.each(["localhost:5293", "127.0.0.1:5293", "[::1]:5293"])(
    "allows local HTTP during development (%s)",
    (host) => {
      expect(parse(`http://${host}`).backendApiUrl).toBe(`http://${host}`);
    },
  );

  it.each([
    ["http://api.example.com", "development"],
    ["http://localhost:5293", "production"],
    ["http://localhost:5293", "test"],
  ])("rejects HTTP for %s in %s", (value, mode) => {
    expect(() => parse(value, mode)).toThrow("BACKEND_API_URL must use HTTPS");
  });

  it("does not expose rejected credentials in the error message", () => {
    expect(() => parse("https://user:private-secret@localhost:7221")).toThrow(
      /^BACKEND_API_URL must be an HTTP\(S\) origin without credentials, path, query or fragment\.$/,
    );
  });

  it("does not use an implicit default or public environment variable", () => {
    expect(() => parseServerEnv({ NEXT_PUBLIC_BACKEND_API_URL: "https://localhost:7221" })).toThrow(
      "BACKEND_API_URL is required.",
    );
  });
});
