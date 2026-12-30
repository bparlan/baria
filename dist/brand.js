// A token's logo and name for tables. The logo is decoration; the name carries the meaning.
export function brandImage(root, brands, key, size = 22) {
  const image = Object.assign(document.createElement("img"), { src: `${root}logos/${brands[key].file}`, width: size, height: size, alt: "" });
  if (brands[key].dark) image.className = "dark";
  return image;
}

export function brandName(root, brands, key, name = key) {
  const span = Object.assign(document.createElement("span"), { className: "asset" });
  span.append(brandImage(root, brands, key), name);
  return span;
}
