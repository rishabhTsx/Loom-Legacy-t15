import api from "./axiosInstance";

export async function getProducts(signal) {
  const { data } = await api.get("/products", { signal });
  return data.data.products;
}

export async function getProduct(id, signal) {
  const { data } = await api.get("/products/" + encodeURIComponent(id), {
    signal,
  });
  return data.data.product;
}

export async function saveProduct(id, values, images) {
  let body = values;
  if (images.length) {
    body = new FormData();
    for (const [key, value] of Object.entries(values)) {
      body.append(
        key,
        typeof value === "string" ? value : JSON.stringify(value),
      );
    }
    for (const file of images) body.append("images", file);
  }
  const { data } = id
    ? await api.put("/products/" + id, body)
    : await api.post("/products", body);
  return data.data.product;
}

export function deleteProduct(id) {
  return api.delete("/products/" + id);
}

export function ownsProduct(user, product) {
  return (
    ["seller", "admin"].includes(user?.role) && user.id === product.sellerID
  );
}

export function formatPrice({ amount, currency }) {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}
