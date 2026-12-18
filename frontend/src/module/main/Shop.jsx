import { useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, Search } from "lucide-react";
import { useProducts } from "../../hooks/product.hook";
import { formatPrice } from "../../api/product.api";
import ProductImage from "../../components/ProductImage";
import ProductStatus from "../../components/ProductStatus";

const Shop = () => {
  const { data: products, error, retry } = useProducts();
  const [search, setSearch] = useState("");
  if (!products) return <ProductStatus error={error} retry={retry} />;
  const items = products.filter((item) =>
    item.title.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <main className="page">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-8">
        <div>
          <p className="eyebrow">Loom &amp; Legacy</p>
          <h1 className="headline">
            The <em>collection.</em>
          </h1>
        </div>
        {!!products.length && (
          <label className="flex w-full items-center gap-3 border-b border-stone-600 py-3 text-sm text-stone-400 focus-within:border-[#d3ad75] sm:w-64">
            <Search size={18} />
            <input
              type="search"
              aria-label="Search products"
              placeholder="Search products"
              className="w-full bg-transparent outline-none"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        )}
      </div>
      {!items.length ? (
        <section
          className="weave flex min-h-72 flex-col items-center justify-center gap-5 px-5 text-center"
          role="status"
        >
          <p className="font-serif text-3xl">
            {products.length ? "No matching products" : "No products yet"}
          </p>
          {products.length > 0 && (
            <button className="secondary" onClick={() => setSearch("")}>
              Clear search
            </button>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((product) => (
            <Link
              key={product._id}
              className="group min-w-0"
              to={"/shop/" + product._id}
            >
              <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-[#242329]">
                <ProductImage src={product.images[0]} title={product.title} />
                {!product.sizes.some((s) => s.stock > 0) && (
                  <span className="absolute left-4 top-4 bg-[#111114] px-4 py-2 text-xs">
                    Sold out
                  </span>
                )}
              </div>
              <div className="mt-5 flex justify-between gap-4">
                <h2 className="min-w-0 break-words font-serif text-2xl group-hover:text-[#d3ad75]">
                  {product.title}
                </h2>
                <ArrowUpRight className="shrink-0 text-[#d3ad75]" size={20} />
              </div>
              <p className="mt-2 text-sm text-stone-400">
                {formatPrice(product.price)}
              </p>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
};
export default Shop;
