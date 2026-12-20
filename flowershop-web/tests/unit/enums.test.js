// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  CHECKOUT_PAYMENT_METHODS,
  DOMAIN_ENUMS,
  JWT_ROLES,
  USER_ROLE,
  PAYMENT_METHOD,
} from "@/constants/enums";
import { getEnumLabel } from "@/constants/enum-labels";

const directory = new URL("../../../FlowerShop.Domain/Enums/", import.meta.url);

// Current BE enums use explicit decimal integer assignments. Fail closed if syntax changes.
function readBackendEnum(name) {
  const source = readFileSync(new URL(`${name}.cs`, directory), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "");
  const body = source.match(new RegExp(`\\benum ${name}\\s*\\{([^}]*)\\}`))?.[1];
  assert.ok(body, `Missing enum ${name}`);
  const members = body
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return Object.fromEntries(
    members.map((member) => {
      const match = /^([A-Za-z_]\w*)\s*=\s*(-?\d+)$/.exec(member);
      assert.ok(match, `Unsupported enum declaration in ${name}`);
      return [match[1], Number(match[2])];
    }),
  );
}

describe("backend enum contract", () => {
  for (const [name, values] of Object.entries(DOMAIN_ENUMS)) {
    it(`matches ${name} in the backend source`, () => {
      assert.deepEqual(values, readBackendEnum(name));
    });
  }
  it("covers every domain enum of the API and all 50 current values", () => {
    assert.deepEqual(
      readdirSync(directory)
        // Payment attempts, the message queue and account codes stay inside the Backend.
        .filter(
          (name) => name.endsWith(".cs") && !/^(?:PaymentAttempt|Outbox|AccountToken)/.test(name),
        )
        .sort(),
      Object.keys(DOMAIN_ENUMS)
        .map((name) => `${name}.cs`)
        .sort(),
    );
    assert.equal(
      Object.values(DOMAIN_ENUMS).reduce((sum, values) => sum + Object.keys(values).length, 0),
      50,
    );
  });
  it("freezes the registry and all members", () => {
    assert.ok(Object.isFrozen(DOMAIN_ENUMS));
    assert.ok(Object.values(DOMAIN_ENUMS).every(Object.isFrozen));
  });
  it("distinguishes numeric roles from JWT role claims", () => {
    assert.deepEqual(USER_ROLE, { Customer: 0, Admin: 1 });
    assert.deepEqual(JWT_ROLES, { Customer: "Customer", Admin: "Admin" });
  });
  it("supports COD and bank transfer for checkout", () => {
    assert.deepEqual(CHECKOUT_PAYMENT_METHODS, [
      PAYMENT_METHOD.CashOnDelivery,
      PAYMENT_METHOD.BankTransfer,
    ]);
    assert.ok(Object.isFrozen(CHECKOUT_PAYMENT_METHODS));
  });
  it("provides a label for every enum member", () => {
    for (const [name, values] of Object.entries(DOMAIN_ENUMS)) {
      for (const [member, value] of Object.entries(values)) {
        const label = getEnumLabel(name, value);
        assert.ok(typeof label === "string" && label.length > 0);
        if (member !== "Unknown") assert.notEqual(label, "Không xác định");
      }
    }
    assert.equal(getEnumLabel("OrderStatus", 3), "Đang giao hàng");
    assert.equal(getEnumLabel("PaymentStatus", 2), "Đã thanh toán");
  });
  it("does not coerce numeric strings or expose unknown values", () => {
    for (const [name, value] of [
      ["OrderStatus", "3"],
      ["OrderStatus", 99],
      ["__proto__", 0],
      ["OrderStatus", null],
    ]) {
      assert.equal(getEnumLabel(name, value), "Không xác định");
    }
  });
});
