// @vitest-environment node
import { expect, it } from "vitest";
import { getImageLoader } from "@/utils/image-size";

const load = (src, width) => getImageLoader(src)({ src, width });

it("asks Cloudinary for the width and the best format", () => {
  expect(load("https://res.cloudinary.com/demo/image/upload/v17/shop/a.png", 384)).toBe(
    "https://res.cloudinary.com/demo/image/upload/c_limit,f_auto,q_auto,w_384/v17/shop/a.png",
  );
});

it("shrinks both sides of an Unsplash crop and never enlarges it", () => {
  const src = "https://images.unsplash.com/photo-1?fm=jpg&q=75&w=960&h=1200&fit=crop&fp-x=0.6";
  const read = (width) => Object.fromEntries(new URL(load(src, width)).searchParams);
  expect(read(384)).toEqual({
    q: "75",
    w: "384",
    h: "480",
    fit: "crop",
    "fp-x": "0.6",
    auto: "format",
  });
  expect(read(1920)).toMatchObject({ w: "960", h: "1200" });
});

it("leaves other addresses alone", () => {
  for (const src of [
    "https://images.example.test/a.png",
    "https://res.cloudinary.com/demo/image/upload/w_100/v17/a.png",
    "https://res.cloudinary.com.example.test/demo/image/upload/v17/a.png",
    "/images/a.png",
  ]) {
    expect(getImageLoader(src)).toBeNull();
  }
});
