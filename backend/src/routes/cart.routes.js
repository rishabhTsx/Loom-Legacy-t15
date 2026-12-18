import express from "express"

const cartRoute = express.Router()


/**
 * @method POST
 * @route /api/cart
 * @access planned for authenticated users
 * @description Add a product to the user's cart. This route is not mounted yet.
 * @param req.body = { productId, quantity, size }
 */
cartRoute.post("/",)

export default cartRoute;
