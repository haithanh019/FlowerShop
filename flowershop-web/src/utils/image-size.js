// The two hosts of the shop's pictures make smaller files on request. Returns null for every other
// address, which is then loaded as it is.
export function getImageLoader(src) {
  if (!URL.canParse(src)) return null;
  const { hostname, pathname } = new URL(src);
  // Only plain addresses: one that already has a transformation starts with something else.
  if (hostname === "res.cloudinary.com" && /\/image\/upload\/v\d+\//.test(pathname)) {
    return ({ src: url, width }) =>
      url.replace("/image/upload/", `/image/upload/c_limit,f_auto,q_auto,w_${width}/`);
  }
  if (hostname === "images.unsplash.com") return loadFromUnsplash;
  return null;
}

// Keeps the crop of the stored address: both sides shrink together, and nothing is enlarged.
function loadFromUnsplash({ src, width }) {
  const url = new URL(src);
  const [fullWidth, fullHeight] = ["w", "h"].map((name) => Number(url.searchParams.get(name)));
  if (!fullWidth || width < fullWidth) {
    url.searchParams.set("w", width);
    if (fullWidth && fullHeight) {
      url.searchParams.set("h", Math.round((fullHeight * width) / fullWidth));
    }
  }
  url.searchParams.delete("fm");
  url.searchParams.set("auto", "format");
  return url.href;
}
