import { expect, test } from "@playwright/test";

function luminance(hex) {
  const channels = hex.match(/[\da-f]{2}/gi).map((part) => parseInt(part, 16) / 255);
  const [r, g, b] = channels.map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [lower, higher] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (higher + 0.05) / (lower + 0.05);
}

const palette = {
  primary: "#1f6a8c",
  "primary-hover": "#17526d",
  "on-primary": "#ffffff",
  accent: "#80c4de",
  "on-accent": "#33241c",
  leaf: "#8a5a3c",
  cherry: "#c8232f",
  star: "#c98200",
  blush: "#e3f3fa",
  deep: "#17384a",
  "on-deep": "#e3f3fa",
  background: "#ffffff",
  subtle: "#f5f0ec",
  surface: "#ffffff",
  foreground: "#33241c",
  muted: "#5f5650",
  border: "#eadfd6",
  "control-border": "#6f8791",
  focus: "#17526d",
  success: "#28623b",
  "success-soft": "#e7f3e9",
  warning: "#805414",
  "warning-soft": "#fff3d7",
  danger: "#b3261e",
  "danger-soft": "#fdecea",
  info: "#285977",
  "info-soft": "#e7f1f7",
};

test("publishes all palette tokens and accessible intended color pairs", async ({ page }) => {
  await page.goto("/");
  const actual = await page.evaluate((names) => {
    const styles = getComputedStyle(document.documentElement);
    const probe = document.createElement("span");
    probe.hidden = true;
    document.body.append(probe);
    try {
      return Object.fromEntries(
        names.map((name) => {
          const token = `--color-${name}`;
          if (!styles.getPropertyValue(token).trim()) return [name, null];
          // Production CSS can minify #ffffff to #fff or white.
          probe.style.backgroundColor = `var(${token})`;
          const color = getComputedStyle(probe).backgroundColor;
          const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(color);
          return [
            name,
            rgb
              ? `#${rgb
                  .slice(1)
                  .map((n) => Number(n).toString(16).padStart(2, "0"))
                  .join("")}`
              : null,
          ];
        }),
      );
    } finally {
      probe.remove();
    }
  }, Object.keys(palette));
  expect(actual).toEqual(palette);
  for (const [a, b] of [
    ["on-primary", "primary"],
    ["on-primary", "primary-hover"],
    ["on-accent", "accent"],
    ["on-primary", "cherry"],
    ["foreground", "background"],
    ["foreground", "surface"],
    ["primary", "surface"],
    ["primary", "blush"],
    ["muted", "blush"],
    ["on-deep", "deep"],
    ["leaf", "background"],
    ["muted", "background"],
    ["muted", "subtle"],
    ["primary", "subtle"],
    ["muted", "surface"],
    ["success", "success-soft"],
    ["warning", "warning-soft"],
    ["danger", "danger-soft"],
    ["info", "info-soft"],
  ]) {
    expect(contrast(actual[a], actual[b]), `${a} on ${b}`).toBeGreaterThanOrEqual(4.5);
  }
  for (const [a, b] of [
    ["control-border", "surface"],
    ["control-border", "background"],
    ["star", "surface"],
    ["focus", "surface"],
    ["focus", "background"],
  ]) {
    expect(contrast(actual[a], actual[b]), `${a} on ${b}`).toBeGreaterThanOrEqual(3);
  }
});

test("applies global body styles and semantic Tailwind utilities", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.locator("body")).toHaveCSS("color", "rgb(51, 36, 28)");
  await expect(page.locator('section[aria-labelledby="home-title"]')).toHaveCSS(
    "background-color",
    "rgb(227, 243, 250)",
  );
  const heading = page.getByRole("heading", { level: 1, name: "Trao hoa, gửi yêu thương" });
  await expect(heading).toHaveCSS("color", "rgb(51, 36, 28)");
  await expect(heading).toHaveCSS("font-family", /Playfair Display/);
  // Stacked Vietnamese diacritics must come from the display font, not a system fallback.
  const loaded = await page.evaluate(async () => {
    const faces = await document.fonts.load('600 36px "Playfair Display"', "ầồấ");
    return faces.map(({ status }) => status);
  });
  expect(loaded).toContain("loaded");
});

for (const width of [320, 1440]) {
  test(`foundation pages fit a ${width}px viewport without horizontal overflow`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/test-not-found"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    }
  });
}

test("not-found home link supports keyboard navigation and a visible focus outline", async ({
  page,
}) => {
  await page.goto("/test-not-found");
  const link = page.getByRole("link", { name: "Về trang chủ" });
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS("outline-style", "solid");
  await expect(link).toHaveCSS("outline-width", "2px");
  await expect(link).toHaveCSS("outline-color", "rgb(23, 82, 109)");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/");
});

test("respects reduced motion tokens and keeps the initial light theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  // Production CSS minification may serialize 150ms as .15s, so compare milliseconds.
  const durations = () =>
    page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return ["fast", "normal"].map((name) => {
        const value = style.getPropertyValue(`--motion-duration-${name}`).trim();
        return Number.parseFloat(value) * (value.endsWith("ms") ? 1 : 1000);
      });
    });
  expect(await durations()).toEqual([0, 0]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(durations).toEqual([150, 250]);
});
