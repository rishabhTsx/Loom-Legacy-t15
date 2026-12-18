import { ArrowUpRight, PackageOpen, Plus } from "lucide-react";
import { Link } from "react-router";
import { useAuth } from "../../hooks/auth.hook";
import { useProducts } from "../../hooks/product.hook";
import { formatPrice, ownsProduct } from "../../api/product.api";
import ProductImage from "../../components/ProductImage";

const AdminPanel = () => {
  const { user } = useAuth();
  const { data, error, retry } = useProducts();
  const products = data?.filter((product) => ownsProduct(user, product));

  return (
    <main className="page">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-9">
        <div>
          <p className="eyebrow">Loom &amp; Legacy</p>
          <h1 className="headline">
            Admin <em>panel.</em>
          </h1>
        </div>
        <Link to="/shop/new" className="primary">
          <Plus size={17} aria-hidden="true" /> Add product
        </Link>
      </div>

      <section className="mt-10" aria-labelledby="inventory">
        <h2 className="mb-6 font-serif text-3xl" id="inventory">
          My published products
        </h2>
        {error ? (
          <div role="alert" className="flex flex-wrap items-center gap-4">
            {error}
            <button className="secondary" onClick={retry}>
              Try again
            </button>
          </div>
        ) : !products ? (
          <p role="status">Loading products…</p>
        ) : !products.length ? (
          <div className="weave flex min-h-64 flex-col items-center justify-center gap-4 px-6 text-center">
            <PackageOpen
              size={38}
              strokeWidth={1.25}
              className="text-[#d3ad75]"
              aria-hidden="true"
            />
            <p className="font-serif text-2xl">Your collection is empty.</p>
            <p className="text-sm text-stone-300">
              Select Add product to publish your first item in the shop.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-white/10">
            {products.map((product) => {
              const stock = product.sizes.reduce(
                (total, item) => total + item.stock,
                0,
              );
              return (
                <li key={product._id}>
                  <Link
                    to={"/shop/" + product._id}
                    className="group flex items-center gap-4 py-5 sm:gap-6"
                  >
                    <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg [&_span]:text-xl">
                      <ProductImage
                        src={product.images[0]}
                        title={product.title}
                      />
                    </div>
                    <div className="grid min-w-0 flex-1 items-center gap-1 sm:grid-cols-[1fr_8rem_8rem] sm:gap-6">
                      <h3 className="break-words font-serif text-xl group-hover:text-[#d3ad75]">
                        {product.title}
                      </h3>
                      <span className="text-sm text-stone-300">
                        {formatPrice(product.price)}
                      </span>
                      <span className="text-sm text-[#d3ad75]">
                        {stock ? stock + " in stock" : "Sold out"}
                      </span>
                    </div>
                    <ArrowUpRight
                      className="shrink-0 text-stone-400 group-hover:text-[#d3ad75]"
                      size={19}
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
};

export default AdminPanel;
