import cartModel from "../model/cart.model.js";
import productModel from "../model/product.model.js";
import { config } from "../config/env.js";
import {
  getTestRazorpay,
  validSignature,
} from "../services/razorpay.service.js";

function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}

async function getCart(user) {
  return (await cartModel.findOne({ user })) || new cartModel({ user });
}

// Read current catalog prices and keep deleted items removable from the cart.
async function summarize(cart) {
  const products = await productModel
    .find({
      _id: { $in: cart.products.map((item) => item.product) },
      published: true,
    })
    .select("title price sizes images")
    .lean();
  const byId = new Map(
    products.map((product) => [String(product._id), product]),
  );
  const items = cart.products.map(({ id, product, size, quantity }) => {
    const item = byId.get(String(product));
    const stock =
      item?.sizes.find((option) => option.size === size)?.stock ?? 0;
    const unitAmount = item ? Math.round(item.price.amount * 100) : 0;
    return {
      id,
      productId: product,
      title: item?.title || "Unavailable product",
      image: item?.images[0],
      size,
      quantity,
      stock,
      currency: item?.price.currency,
      amount: unitAmount * quantity,
    };
  });
  const currencies = new Set(
    items.map((item) => item.currency).filter(Boolean),
  );
  const amount = items.reduce((total, item) => total + item.amount, 0);
  let issue;
  if (!items.length) issue = "Your cart is empty.";
  else if (items.some((item) => item.stock < item.quantity))
    issue = "Update or remove unavailable items before checkout.";
  else if (currencies.size > 1) issue = "Check out one currency at a time.";
  else if (!Number.isSafeInteger(amount) || amount <= 0)
    issue = "Checkout requires a positive total.";
  return {
    items,
    amount,
    currency: currencies.size === 1 ? items[0].currency : null,
    issue,
  };
}

async function sendCart(res, cart) {
  res.json({ success: true, data: { cart: await summarize(cart) } });
}

export async function getCartController(req, res) {
  return sendCart(res, await getCart(req.user.id));
}

async function setItem(req, res, adding) {
  const cart = await getCart(req.user.id);
  const { productId, size, quantity = 1 } = req.body;
  const item = adding
    ? cart.products.find(
        (line) => line.product.equals(productId) && line.size === size,
      )
    : cart.products.id(req.params.itemId);
  if (!adding && !item) return fail(res, 404, "Cart item not found");
  const product = await productModel.findOne({
    _id: item?.product ?? productId,
    published: true,
  });
  if (!product) return fail(res, 404, "Product unavailable");
  const selected = product.sizes.find(
    (option) => option.size === (item?.size ?? size),
  );
  const next = adding && item ? item.quantity + quantity : quantity;
  if (!selected || next > selected.stock)
    return fail(res, 409, "Not enough stock for this size.");
  if (item) item.quantity = next;
  else cart.products.push({ product: product._id, size, quantity });
  cart.checkout = undefined;
  await cart.save();
  return sendCart(res, cart);
}

export const addToCartController = (req, res) => setItem(req, res, true);
export const updateCartController = (req, res) => setItem(req, res, false);

export async function removeFromCartController(req, res) {
  const cart = await getCart(req.user.id);
  const item = cart.products.id(req.params.itemId);
  if (!item) return fail(res, 404, "Cart item not found");
  item.deleteOne();
  cart.checkout = undefined;
  await cart.save();
  return sendCart(res, cart);
}

export async function checkoutController(req, res) {
  const cart = await getCart(req.user.id);
  const { amount, currency, issue } = await summarize(cart);
  if (issue) return fail(res, 409, issue);
  const razorpay = getTestRazorpay();
  if (!razorpay)
    return fail(res, 503, "Razorpay test keys are not configured.");
  let order;
  try {
    order = await razorpay.orders.create({ amount, currency });
  } catch {
    return fail(
      res,
      502,
      "Could not start Razorpay test checkout. Please try again.",
    );
  }
  if (!order.id || order.amount !== amount || order.currency !== currency)
    return fail(res, 502, "Invalid Razorpay order.");
  cart.checkout = { orderId: order.id, amount, currency };
  await cart.save();
  res.status(201).json({
    success: true,
    data: {
      key: config.RAZORPAY_KEY_ID,
      orderId: order.id,
      amount,
      currency,
    },
  });
}

export async function verifyCheckoutController(req, res) {
  const {
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  } = req.body;
  const razorpay = getTestRazorpay();
  if (!razorpay)
    return fail(res, 503, "Razorpay test keys are not configured.");
  const cart = await cartModel.findOne({
    user: req.user.id,
    "checkout.orderId": orderId,
  });
  if (!cart)
    return fail(
      res,
      409,
      "Checkout expired or cart changed. Please start again.",
    );
  const checkout = cart.checkout;
  if (!validSignature(checkout.orderId, paymentId, signature))
    return fail(res, 400, "Invalid payment signature.");
  if (checkout.paymentId && checkout.paymentId !== paymentId)
    return fail(res, 409, "Order already completed.");
  if (!checkout.paymentId) {
    let payment;
    try {
      payment = await razorpay.payments.fetch(paymentId);
    } catch {
      return fail(
        res,
        502,
        "Could not verify the test payment. Please retry verification.",
      );
    }
    if (
      payment.id !== paymentId ||
      payment.order_id !== checkout.orderId ||
      payment.amount !== checkout.amount ||
      payment.currency !== checkout.currency ||
      payment.status !== "captured"
    ) {
      return fail(res, 409, "Test payment has not been confirmed.");
    }
    // Test mode does not change inventory. A concurrent cart edit invalidates this save.
    cart.checkout.paymentId = paymentId;
    cart.products = [];
    await cart.save();
  }
  res.json({
    success: true,
    data: {
      orderId,
      paymentId,
      amount: checkout.amount,
      currency: checkout.currency,
    },
  });
}
