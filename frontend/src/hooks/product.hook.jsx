import { useEffect, useState } from "react";
import { getProduct, getProducts } from "../api/product.api";

export function useProducts(id) {
  const [result, setResult] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const request = id
      ? getProduct(id, controller.signal)
      : getProducts(controller.signal);
    request
      .then((data) => {
        if (!controller.signal.aborted) setResult({ id, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({
            id,
            error: [400, 404].includes(error.response?.status)
              ? "Product not found."
              : "Could not load the collection.",
          });
      });
    return () => controller.abort();
  }, [id, attempt]);
  function retry() {
    setResult({});
    setAttempt((n) => n + 1);
  }
  return { ...(result.id === id ? result : {}), retry };
}
