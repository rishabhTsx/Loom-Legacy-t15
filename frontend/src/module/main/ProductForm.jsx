import { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import toast from "react-hot-toast";
import { useAuth } from "../../hooks/auth.hook";
import { useProducts } from "../../hooks/product.hook";
import { ownsProduct, saveProduct } from "../../api/product.api";
import { getErrors } from "../../api/axiosInstance";
import ProductStatus from "../../components/ProductStatus";

const sizes = ["XS", "S", "M", "L", "XL", "XXL"];

function ProductForm({ product }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState([]);
  const [images, setImages] = useState([]);
  const id = product?._id;
  const cancelPath = id ? "/shop/" + id : isAdmin ? "/admin" : "/shop";
  async function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const stocks = sizes
      .filter((size) => form.get(size) !== "")
      .map((size) => ({ size, stock: Number(form.get(size)) }));
    if (!stocks.length)
      return setErrors(["Enter stock for at least one size."]);
    if (
      images.length > 5 ||
      images.some(
        (file) =>
          file.size > 1024 * 1024 ||
          !["image/png", "image/jpeg", "image/webp"].includes(file.type),
      )
    ) {
      return setErrors([
        "Choose up to five JPEG, PNG or WebP images, each 1 MB or smaller.",
      ]);
    }
    const values = {
      title: form.get("title").trim(),
      description: form.get("description").trim(),
      price: {
        amount: Number(form.get("amount")),
        currency: form.get("currency"),
      },
      sizes: stocks,
    };
    setPending(true);
    setErrors([]);
    try {
      const saved = await saveProduct(id, values, images);
      toast.success(id ? "Product updated" : "Product created");
      navigate("/shop/" + saved._id, { replace: true });
    } catch (error) {
      setErrors(
        getErrors(error).map(({ field, message }) =>
          field === "form" ? message : field + " — " + message,
        ),
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="page max-w-3xl">
      <p className="eyebrow">
        {isAdmin ? <Link to="/admin">Admin panel</Link> : "Seller studio"}
      </p>
      <h1 className="headline">
        {id ? "Edit" : "Add"} <em>product.</em>
      </h1>
      <form onSubmit={handleSubmit} className="mt-10 space-y-7">
        <div>
          <label className="label" htmlFor="title">
            Product title
          </label>
          <input
            className="field"
            name="title"
            id="title"
            required
            minLength={2}
            maxLength={100}
            defaultValue={product?.title}
          />
        </div>
        <div>
          <label className="label" htmlFor="description">
            Description
          </label>
          <textarea
            className="field"
            rows={4}
            id="description"
            name="description"
            required
            minLength={20}
            maxLength={500}
            placeholder="Describe the product in 20 to 500 characters"
            defaultValue={product?.description}
          />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-5">
          <div>
            <label className="label" htmlFor="amount">
              Price
            </label>
            <input
              className="field"
              type="number"
              name="amount"
              id="amount"
              min="0"
              step="0.01"
              required
              defaultValue={product?.price.amount}
            />
          </div>
          <div>
            <label className="label" htmlFor="currency">
              Currency
            </label>
            <select
              className="field"
              name="currency"
              id="currency"
              defaultValue={product?.price.currency}
            >
              <option>INR</option>
              <option>USD</option>
            </select>
          </div>
        </div>
        <fieldset className="border-y border-white/10 py-6">
          <legend className="label pr-4">Stock by size</legend>
          <p className="mb-5 text-sm text-stone-400">
            Leave unavailable sizes blank. Use 0 for a sold-out size.
          </p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {sizes.map((size) => (
              <div key={size}>
                <label className="label" htmlFor={size}>
                  {size}
                </label>
                <input
                  className="field"
                  id={size}
                  name={size}
                  type="number"
                  min="0"
                  step="1"
                  placeholder="—"
                  defaultValue={
                    product?.sizes.find((item) => item.size === size)?.stock
                  }
                />
              </div>
            ))}
          </div>
        </fieldset>
        <div>
          <label className="label" htmlFor="images">
            Product images (optional)
          </label>
          <p className="mb-4 text-sm text-stone-400">
            Up to 5 JPEG, PNG or WebP files, 1 MB each.{" "}
            {product?.images.length > 0 &&
              "Selecting new images replaces the existing set."}
          </p>
          <input
            className="field file:mr-4 file:cursor-pointer file:text-[#d3ad75]"
            id="images"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(event) => setImages(Array.from(event.target.files))}
          />
          {images.length > 0 ? (
            <p className="mt-3 break-all text-sm text-stone-400">
              {images.map((file) => file.name).join(", ")}
            </p>
          ) : (
            <div className="mt-3 flex gap-3">
              {product?.images.map((src) => (
                <img
                  className="aspect-square w-1/6 rounded-lg object-cover"
                  key={src}
                  src={src}
                  alt="Current product"
                />
              ))}
            </div>
          )}
        </div>
        {!!errors.length && (
          <ul role="alert" className="error">
            {errors.map((message, index) => (
              <li key={index}>{message}</li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="primary" disabled={pending}>
            {pending ? "Saving…" : id ? "Save changes" : "Create product"}
          </button>
          {!pending && (
            <Link className="secondary" to={cancelPath}>
              Cancel
            </Link>
          )}
        </div>
      </form>
    </main>
  );
}

export function EditProduct() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: product, error, retry } = useProducts(id);
  if (!product) return <ProductStatus error={error} retry={retry} />;
  if (!ownsProduct(user, product))
    return <Navigate to={"/shop/" + id} replace />;
  return <ProductForm key={id} product={product} />;
}

export default ProductForm;
