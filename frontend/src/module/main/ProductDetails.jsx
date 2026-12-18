import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../hooks/auth.hook";
import { useProducts } from "../../hooks/product.hook";
import { deleteProduct, formatPrice, ownsProduct } from "../../api/product.api";
import AddToCart from "../../components/AddToCart";
import ProductStatus from "../../components/ProductStatus";
import ProductImage from "../../components/ProductImage";

function OwnerActions({ product }) {
  const dialog = useRef(null);
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function handleDelete() {
    setPending(true);
    try {
      await deleteProduct(product._id);
      toast.success("Product deleted");
      navigate("/shop", { replace: true });
    } catch {
      setError("Could not delete this product. Please try again.");
      setPending(false);
    }
  }
  return (
    <div className="mt-10 flex flex-wrap gap-3">
      <Link className="primary" to={"/shop/" + product._id + "/edit"}>
        <Pencil size={15} />
        Edit product
      </Link>
      <button
        className="secondary"
        onClick={() => {
          setError("");
          dialog.current.showModal();
        }}
      >
        <Trash2 size={15} />
        Delete
      </button>
      <dialog
        ref={dialog}
        className="m-auto w-[min(92vw,420px)] rounded-xl border border-white/10 bg-[#19191d] p-7 text-[#eee7dd] backdrop:bg-black/75"
        aria-labelledby="delete-title"
        onCancel={(e) => {
          if (pending) e.preventDefault();
        }}
      >
        <h2 id="delete-title" className="break-words font-serif text-3xl">
          Delete {product.title}?
        </h2>
        <p className="my-5 text-sm text-stone-400">
          This permanently removes the product from the collection.
        </p>
        {error && (
          <p className="error mb-4" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button
            className="secondary"
            disabled={pending}
            onClick={() => dialog.current.close()}
          >
            Cancel
          </button>
          <button className="primary" disabled={pending} onClick={handleDelete}>
            {pending ? "Deleting…" : "Delete product"}
          </button>
        </div>
      </dialog>
    </div>
  );
}

const ProductDetails = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: product, error, retry } = useProducts(id);
  const [selected, setSelected] = useState(0);
  if (!product) return <ProductStatus error={error} retry={retry} />;
  return (
    <main className="page">
      <Link className="eyebrow inline-flex items-center gap-2" to="/shop">
        <ArrowLeft size={16} />
        All products
      </Link>
      <div className="mt-7 grid gap-10 md:grid-cols-2 lg:gap-20">
        <section>
          <div className="aspect-[4/5] max-h-[70vh] w-full overflow-hidden rounded-xl">
            <ProductImage
              src={product.images[selected] || product.images[0]}
              title={product.title}
            />
          </div>
          {product.images.length > 1 && (
            <div className="mt-4 flex gap-3">
              {product.images.map((src, i) => (
                <button
                  className="aspect-square w-1/6 overflow-hidden rounded-md aria-pressed:ring-2 aria-pressed:ring-[#d3ad75]"
                  key={src}
                  aria-pressed={selected === i}
                  aria-label={"Show image " + (i + 1)}
                  onClick={() => setSelected(i)}
                >
                  <ProductImage src={src} title={product.title} />
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="min-w-0 md:pt-8">
          <p className="eyebrow">Loom &amp; Legacy</p>
          <h1 className="headline">{product.title}</h1>
          <p className="mt-6 font-serif text-3xl text-[#d3ad75]">
            {formatPrice(product.price)}
          </p>
          <p className="my-8 whitespace-pre-line break-words text-base leading-7 text-stone-300">
            {product.description}
          </p>
          <h2 className="label border-t border-white/10 pt-7">
            Size availability
          </h2>
          <ul className="divide-y divide-white/10">
            {product.sizes.map(({ size, stock }) => (
              <li key={size} className="flex justify-between py-3 text-sm">
                <span>{size}</span>
                <span className="text-stone-400">
                  {stock ? stock + " in stock" : "Sold out"}
                </span>
              </li>
            ))}
          </ul>
          {ownsProduct(user, product) ? (
            <OwnerActions product={product} />
          ) : (
            <AddToCart key={id} product={product} />
          )}
        </section>
      </div>
    </main>
  );
};
export default ProductDetails;
