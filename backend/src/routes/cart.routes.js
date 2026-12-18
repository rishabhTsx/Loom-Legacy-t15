import express from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import {
  addToCartController,
  getCartController,
  updateCartController,
  removeFromCartController,
  checkoutController,
  verifyCheckoutController,
} from "../controllers/cart.controller.js";
import {
  addCartValidator,
  updateCartValidator,
  itemValidator,
  paymentValidator,
} from "../validators/cart.validator.js";

const cartRoutes = express.Router();
cartRoutes.use(authenticate);

/**
 * @method GET
 * @route /api/cart
 * @access authenticated
 * @description Get the current user's items, availability and totals.
 */
cartRoutes.get("/", getCartController);

/**
 * @method POST
 * @route /api/cart
 * @access authenticated
 * @description Add a product or increase the quantity for the same size.
 * @param req.body = { productId, size, quantity }
 */
cartRoutes.post("/", addCartValidator, addToCartController);

/**
 * @method PATCH
 * @route /api/cart/:itemId
 * @access authenticated
 * @description Set the quantity of a cart item.
 * @param req.params.itemId = cart item ID
 * @param req.body = { quantity }
 */
cartRoutes.patch("/:itemId", updateCartValidator, updateCartController);

/**
 * @method DELETE
 * @route /api/cart/:itemId
 * @access authenticated
 * @description Remove one item from the signed-in user's cart.
 * @param req.params.itemId = cart item ID
 */
cartRoutes.delete("/:itemId", itemValidator, removeFromCartController);

/**
 * @method POST
 * @route /api/cart/checkout
 * @access authenticated
 * @description Create a Razorpay test order using current prices and stock.
 */
cartRoutes.post("/checkout", checkoutController);

/**
 * @method POST
 * @route /api/cart/checkout/verify
 * @access authenticated
 * @description Verify the test payment and clear the matching cart.
 * @param req.body = { razorpay_order_id, razorpay_payment_id, razorpay_signature }
 */
cartRoutes.post("/checkout/verify", paymentValidator, verifyCheckoutController);

export default cartRoutes;
