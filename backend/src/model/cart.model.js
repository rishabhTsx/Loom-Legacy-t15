import mongoose from "mongoose";

const cartSchema = new mongoose.Schema(
  {
    products: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          required: true,
        },
        quantity: {
          type: Number,
          min: 1,
          default: 1,
        },
        size: {
          type: String,
          enum: ["XS", "S", "M", "L", "XL", "XXL"],
          required: true,
        },
      },
    ],
    checkout: {
      orderId: String,
      amount: Number,
      currency: String,
      paymentId: String,
    },
    user: {
      unique: true,
      type: mongoose.Schema.Types.ObjectId,
      ref: "users",
      required: true,
    },
  },
  { optimisticConcurrency: true },
);

const cartModel = mongoose.model("carts", cartSchema);

export default cartModel;
