import express from "express";
import {
  createProductController,
  getAllProductController,
  getProductController,
  updateProductController,
  deleteProductController,
} from "../controllers/products.controller.js";
import {
  authenticate,
  authorizeProductWrite,
} from "../middlewares/auth.middleware.js";
import { upload } from "../config/multer.storage.js";
import jsonParse from "../middlewares/jsonParse.js";
import {
  createProductValidator,
  productIdValidator,
  updateProductValidator,
} from "../validators/product.validator.js";

const productRoutes = express.Router();
const productWriter = [authenticate, authorizeProductWrite];
const parseProduct = [upload, jsonParse];

/**
 * @method GET
 * @route /api/products
 * @access public
 * @description List all published products.
 */
productRoutes.get("/", getAllProductController);

/**
 * @method GET
 * @route /api/products/:id
 * @access public
 * @description Return a published product by ID.
 * @param req.params.id = product ID
 */
productRoutes.get("/:id", productIdValidator, getProductController);

/**
 * @method POST
 * @route /api/products
 * @access seller or admin
 * @description Create and publish a product. For multipart forms, encode price and sizes as JSON.
 * @param req.headers.authorization = Bearer <accessToken>
 * @param req.body = { title, description, price: { amount, currency }, sizes: [{ size, stock }] }
 * @param req.files = up to 5 images (JPEG, PNG or WebP, 1 MB each)
 */
productRoutes.post(
  "/",
  productWriter,
  parseProduct,
  createProductValidator,
  createProductController,
);

/**
 * @method PUT
 * @route /api/products/:id
 * @access seller or admin who owns the product
 * @description Update supplied fields. New images replace the existing set.
 * @param req.headers.authorization = Bearer <accessToken>
 * @param req.params.id = product ID
 * @param req.body = any of { title, description, price, sizes }
 * @param req.files = up to 5 images (JPEG, PNG or WebP, 1 MB each)
 */
productRoutes.put(
  "/:id",
  productWriter,
  productIdValidator,
  parseProduct,
  updateProductValidator,
  updateProductController,
);

/**
 * @method DELETE
 * @route /api/products/:id
 * @access seller or admin who owns the product
 * @description Delete a product owned by the signed-in account.
 * @param req.headers.authorization = Bearer <accessToken>
 * @param req.params.id = product ID
 */
productRoutes.delete(
  "/:id",
  productWriter,
  productIdValidator,
  deleteProductController,
);

export default productRoutes;
