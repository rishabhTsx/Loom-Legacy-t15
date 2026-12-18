import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { config } from "../config/env.js";

let client;

// Leave the cart usable without keys and refuse live checkout.
export function getTestRazorpay() {
  const { RAZORPAY_KEY_ID: key_id, RAZORPAY_KEY_SECRET: key_secret } = config;
  if (!key_id?.startsWith("rzp_test_") || !key_secret) return null;
  if (!client) {
    client = new Razorpay({ key_id, key_secret });
    // Retain the request timeout on the SDK's Axios instance.
    client.api.rq.defaults.timeout = 12000;
  }
  return client;
}

export function validSignature(orderId, paymentId, signature) {
  const expected = createHmac("sha256", config.RAZORPAY_KEY_SECRET)
    .update(orderId + "|" + paymentId)
    .digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
