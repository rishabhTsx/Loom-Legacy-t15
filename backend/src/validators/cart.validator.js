import { body, param } from "express-validator";
import { validateRequest } from "../middlewares/error.middleware.js";

const itemId = param("itemId").isMongoId().withMessage("Invalid cart item ID");
const quantity = () =>
  body("quantity")
    .custom((value) => Number.isSafeInteger(value) && value > 0)
    .withMessage("Quantity must be a positive integer");

export const itemValidator = [itemId, validateRequest];
export const addCartValidator = [
  body("productId")
    .isString()
    .bail()
    .isMongoId()
    .withMessage("Invalid product ID"),
  body("size")
    .isString()
    .bail()
    .isIn(["XS", "S", "M", "L", "XL", "XXL"])
    .withMessage("Choose a valid size"),
  quantity().optional(),
  validateRequest,
];
export const updateCartValidator = [itemId, quantity(), validateRequest];
export const paymentValidator = [
  body("razorpay_order_id")
    .isString()
    .bail()
    .matches(/^order_[a-zA-Z0-9]+$/),
  body("razorpay_payment_id")
    .isString()
    .bail()
    .matches(/^pay_[a-zA-Z0-9]+$/),
  body("razorpay_signature")
    .isString()
    .bail()
    .matches(/^[a-f0-9]{64}$/i),
  validateRequest,
];
