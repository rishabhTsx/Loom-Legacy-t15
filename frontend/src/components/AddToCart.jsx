import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ShoppingBag } from "lucide-react";
import { useAuth } from "../hooks/auth.hook";
import { addToCart, cartError } from "../api/cart.api";

const AddToCart = ({ product }) => {
  const { user, isAuthLoading } = useAuth();
  const navigate = useNavigate();
  const available = product.sizes.filter((item) => item.stock > 0);
  const [size, setSize] = useState(available[0]?.size);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  if (isAuthLoading || !available.length) return null;
  if (!user)
    return (
      <Link to="/" className="primary mt-7">
        Log in to add to cart
      </Link>
    );

  async function handleAdd() {
    setPending(true);
    try {
      await addToCart(product._id, size);
      navigate("/cart");
    } catch (error) {
      setError(cartError(error));
      setPending(false);
    }
  }
  return (
    <div className="mt-7">
      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Choose size"
          className="field w-auto"
          value={size}
          onChange={(e) => setSize(e.target.value)}
          disabled={pending}
        >
          {available.map(({ size }) => (
            <option key={size} value={size}>
              Size {size}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="primary"
          onClick={handleAdd}
          disabled={pending}
        >
          <ShoppingBag size={16} />
          {pending ? "Adding…" : "Add to cart"}
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
};
export default AddToCart;
