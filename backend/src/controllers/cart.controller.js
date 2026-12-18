import productModel from "../model/product.model";

export const addToCartController = async (req, res) => {
    const {productId, quantity, size} = req.body;

    const product = await productModel.findById(productId);

    if(!product){
        return res.status(404).json({
            message:"Product not found"
        })
    }

    const selectedSize = product.size.find()
    
};
