import { useState, useEffect } from "react";
import { Link } from "react-router";
import { ArrowLeft, Minus, Plus, Trash2, CheckCircle2 } from "lucide-react";
import {
  getCart,
  changeQuantity,
  openCheckout,
  verifyCheckout,
  cartError,
} from "../../api/cart.api";
import { formatPrice } from "../../api/product.api";
import ProductImage from "../../components/ProductImage";

function price({ amount, currency }) {
  return currency ? formatPrice({ amount: amount / 100, currency }) : "—";
}

function CartItem({ item, onChange, disabled }) {
  return (
    <li className="flex gap-4 border-b border-white/10 py-6">
      <div className="h-28 w-20 shrink-0 overflow-hidden rounded-lg [&_span]:text-xl sm:h-36 sm:w-28">
        <ProductImage src={item.image} title={item.title} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap justify-between gap-2">
          <Link
            className="min-w-0 break-words font-serif text-2xl hover:text-[#d3ad75]"
            to={"/shop/" + item.productId}
          >
            {item.title}
          </Link>
          <span className="text-[#d3ad75]">{price(item)}</span>
        </div>
        <p className="mt-2 text-sm text-stone-400">Size {item.size}</p>
        {item.stock < item.quantity && (
          <p className="error">
            {item.stock ? "Only " + item.stock + " available" : "Unavailable"}
          </p>
        )}
        <div className="mt-4 flex items-center gap-3">
          <div className="flex items-center rounded-lg border border-white/15">
            <button
              className="p-3"
              aria-label="Decrease quantity"
              disabled={disabled || item.quantity <= 1}
              onClick={() =>
                onChange(
                  item.id,
                  Math.min(item.quantity - 1, item.stock || item.quantity),
                )
              }
            >
              <Minus size={14} />
            </button>
            <span className="min-w-6 text-center text-sm">{item.quantity}</span>
            <button
              className="p-3"
              aria-label="Increase quantity"
              disabled={disabled || item.quantity >= item.stock}
              onClick={() => onChange(item.id, item.quantity + 1)}
            >
              <Plus size={14} />
            </button>
          </div>
          <button
            className="p-2 text-stone-400 hover:text-rose-300"
            aria-label="Remove item"
            disabled={disabled}
            onClick={() => onChange(item.id, 0)}
          >
            <Trash2 size={17} />
          </button>
        </div>
      </div>
    </li>
  );
}

const Cart = () => {
  const [cart, setCart] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [payment, setPayment] = useState(null);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    let active = true;
    getCart()
      .then((value) => {
        if (active) setCart(value);
      })
      .catch((error) => {
        if (active) setError(cartError(error));
      });
    return () => {
      active = false;
    };
  }, []);

  async function update(itemId, quantity) {
    setPending(true);
    setError("");
    try {
      setCart(await changeQuantity(itemId, quantity));
      setPayment(null);
    } catch (error) {
      setError(cartError(error));
    } finally {
      setPending(false);
    }
  }

  async function checkout() {
    setPending(true);
    setError("");
    try {
      const result = payment || (await openCheckout(cart));
      if (!result) return;
      setPayment(result);
      setReceipt(await verifyCheckout(result));
    } catch (error) {
      setError(cartError(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="page">
      <Link className="eyebrow inline-flex items-center gap-2" to="/shop">
        <ArrowLeft size={16} />
        Continue shopping
      </Link>
      <h1 className="headline">
        Your <em>cart.</em>
      </h1>
      {receipt ? (
        <section
          role="status"
          className="weave mt-10 grid justify-items-center gap-4 px-5 py-16 text-center"
        >
          <CheckCircle2 size={36} className="text-[#d3ad75]" />
          <h2 className="font-serif text-3xl">Test checkout complete</h2>
          <p>
            {price(receipt)} · {receipt.paymentId}
          </p>
          <p className="text-sm text-stone-300">
            No money was charged. No items will ship.
          </p>
        </section>
      ) : !cart ? (
        <div className="notice">{error || "Loading cart…"}</div>
      ) : !cart.items.length ? (
        <p className="weave mt-10 py-20 text-center font-serif text-3xl">
          Your cart is empty.
        </p>
      ) : (
        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[1fr_22rem]">
          <ul>
            {cart.items.map((item) => (
              <CartItem
                key={item.id}
                item={item}
                onChange={update}
                disabled={pending}
              />
            ))}
          </ul>
          <section className="rounded-xl border border-white/10 bg-[#19191d] p-6">
            <h2 className="font-serif text-2xl">Order summary</h2>
            <div className="my-6 flex justify-between border-y border-white/10 py-5">
              <span>Total</span>
              <span>{price(cart)}</span>
            </div>
            <p className="mb-5 text-sm leading-6 text-stone-400">
              Razorpay Test Mode. Use test payment details only. No real charges
              or deliveries.
            </p>
            <button
              className="primary w-full"
              disabled={pending || !!cart.issue}
              onClick={checkout}
            >
              {pending
                ? "Please wait…"
                : payment
                  ? "Retry verification"
                  : "Test checkout"}
            </button>
            {(cart.issue || error) && (
              <p className="error" role="alert">
                {error || cart.issue}
              </p>
            )}
          </section>
        </div>
      )}
      {error && !receipt && (
        <button
          className="secondary mt-4"
          onClick={() => window.location.reload()}
        >
          Refresh cart
        </button>
      )}
    </main>
  );
};

export default Cart;
