import api, { getErrors } from "./axiosInstance";

export async function getCart() {
  const { data } = await api.get("/cart");
  return data.data.cart;
}
export function addToCart(productId, size) {
  return api.post("/cart", { productId, size, quantity: 1 });
}
export async function changeQuantity(itemId, quantity) {
  const { data } =
    quantity === 0
      ? await api.delete("/cart/" + itemId)
      : await api.patch("/cart/" + itemId, { quantity });
  return data.data.cart;
}

export function cartError(error) {
  return error.isAxiosError ? getErrors(error)[0].message : error.message;
}

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(
        new Error(
          "Could not load Razorpay. Check your connection and try again.",
        ),
      );
    };
    document.head.appendChild(script);
  });
}

export async function openCheckout(cart) {
  const { data } = await api.post("/cart/checkout");
  const { key, orderId, amount, currency } = data.data;
  if (!key.startsWith("rzp_test_"))
    throw new Error("Only Razorpay test mode is supported.");
  if (cart.amount !== amount || cart.currency !== currency)
    throw new Error("Cart total changed. Refresh before continuing.");
  await loadCheckout();
  return new Promise((resolve) => {
    const checkout = new window.Razorpay({
      key,
      order_id: orderId,
      amount,
      currency,
      name: "Loom & Legacy",
      description: "Test checkout",
      theme: { color: "#74552c" },
      handler: resolve,
      modal: { ondismiss: () => resolve(null) },
    });
    checkout.open();
  });
}

export async function verifyCheckout(payment) {
  const { data } = await api.post("/cart/checkout/verify", payment);
  return data.data;
}
