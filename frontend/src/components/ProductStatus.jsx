import { Link } from "react-router";

const ProductStatus = ({ error, retry }) => (
  <main className="notice" role="status">
    {error || "Loading collection…"}
    {error && (
      <div className="mt-6 flex justify-center gap-4">
        <button className="secondary" onClick={retry}>
          Try again
        </button>
        <Link className="primary" to="/shop">
          All products
        </Link>
      </div>
    )}
  </main>
);
export default ProductStatus;
