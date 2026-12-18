import { body, param } from "express-validator";
import { validateRequest } from "../middlewares/error.middleware.js";

export const productIdValidator = [
  param("id").isMongoId().withMessage("Invalid product ID"),
  validateRequest,
];

function productFields(update = false) {
  const field = (name) => (update ? body(name).optional() : body(name));
  const supplied =
    (name) =>
    (_, { req }) =>
      !update || req.body?.[name] !== undefined;
  return [
    field("title")
      .isString()
      .bail()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage("Title must contain 2 to 100 characters"),
    field("description")
      .isString()
      .bail()
      .trim()
      .isLength({ min: 20, max: 500 })
      .withMessage("Description must contain 20 to 500 characters"),
    field("price").isObject().withMessage("Price must be an object"),
    body("price.amount")
      .if(supplied("price"))
      .custom((value) => Number.isFinite(value) && value >= 0)
      .withMessage("Amount must be a non-negative number"),
    body("price.currency")
      .if(supplied("price"))
      .custom((value) => ["INR", "USD"].includes(value))
      .withMessage("Currency must be INR or USD"),
    field("sizes")
      .isArray({ min: 1, max: 6 })
      .withMessage("Provide one to six sizes")
      .bail()
      .custom(
        (sizes) =>
          new Set(sizes.map((item) => item?.size)).size === sizes.length,
      )
      .withMessage("Each size must be unique"),
    body("sizes.*.size")
      .custom((value) => ["XS", "S", "M", "L", "XL", "XXL"].includes(value))
      .withMessage("Invalid size"),
    body("sizes.*.stock")
      .custom((value) => Number.isSafeInteger(value) && value >= 0)
      .withMessage("Stock must be a non-negative integer"),
    body("images")
      .not()
      .exists()
      .withMessage("Submit images as multipart files"),
    body("sellerID")
      .not()
      .exists()
      .withMessage("Product ownership cannot be assigned"),
    validateRequest,
  ];
}

export const createProductValidator = productFields();
export const updateProductValidator = [
  body()
    .custom(
      (_, { req }) =>
        req.files?.length > 0 ||
        ["title", "description", "price", "sizes"].some(
          (name) => req.body?.[name] !== undefined,
        ),
    )
    .withMessage("Provide at least one product field"),
  ...productFields(true),
];
