import { useState } from "react";

const ProductImage = ({ src, title }) => {
  const [failed, setFailed] = useState(null);
  return src && failed !== src ? (
    <img
      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      src={src}
      alt={title}
      onError={() => setFailed(src)}
    />
  ) : (
    <div
      className="weave grid h-full w-full place-items-center"
      aria-label="No product image"
    >
      <span
        aria-hidden="true"
        className="font-serif text-[clamp(2rem,5vw,5rem)] italic tracking-tighter text-[#dfc69f]"
      >
        L&amp;L
      </span>
    </div>
  );
};
export default ProductImage;
