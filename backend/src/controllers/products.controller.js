import productModel from "../model/product.model.js";
import { uploadProductImages } from "../services/storage.service.js";

function productFields({ title, description, price, sizes }) {
  return {
    title,
    description,
    price: price && { amount: price.amount, currency: price.currency },
    sizes: sizes?.map(({ size, stock }) => ({ size, stock })),
  };
}

function notFound(res) {
  return res.status(404).json({ success: false, message: "Product not found" });
}

export const createProductController = async (req, res) => {
  const fields = productFields(req.body);
  const product = await uploadProductImages(req.files, fields.title, (images) =>
    productModel.create({
      ...fields,
      images,
      sellerID: req.user.id,
      published: true,
    }),
  );
  res.status(201).json({
    success: true,
    message: "Product created successfully",
    data: { product },
  });
};

export const getAllProductController = async (req, res) => {
  const products = await productModel.find({ published: true });
  res.json({ success: true, data: { products } });
};

export const getProductController = async (req, res) => {
  const product = await productModel.findOne({
    _id: req.params.id,
    published: true,
  });
  if (!product) return notFound(res);
  res.json({ success: true, data: { product } });
};

export const updateProductController = async (req, res) => {
  const filter = { _id: req.params.id, sellerID: req.user.id };
  const existing = await productModel.findOne(filter).select("title");
  if (!existing) return notFound(res);
  const fields = productFields(req.body || {});
  const product = await uploadProductImages(
    req.files,
    fields.title || existing.title,
    async (images) => {
      // Mongoose omits undefined fields, preserving omitted values and existing images.
      return productModel.findOneAndUpdate(
        filter,
        { $set: { ...fields, images } },
        { returnDocument: "after", runValidators: true },
      );
    },
  );
  if (!product) return notFound(res);
  res.json({ success: true, data: { product } });
};

export const deleteProductController = async (req, res) => {
  const product = await productModel.findOneAndDelete({
    _id: req.params.id,
    sellerID: req.user.id,
  });
  if (!product) return notFound(res);
  res.json({ success: true, message: "Product deleted successfully" });
};
