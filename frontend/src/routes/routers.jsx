import { createBrowserRouter, Navigate } from "react-router";
import AuthLayout from "../layout/AuthLayout";
import LoginPage from "../module/auth/LoginPage";
import Register from "../module/auth/Register";
import ProtectedRoutes from "./ProtectedRoutes";
import MainLayout from "../layout/MainLayout";
import Shop from "../module/main/Shop";
import ProductDetails from "../module/main/ProductDetails";
import ProductForm, { EditProduct } from "../module/main/ProductForm";
import Cart from "../module/main/Cart";
import AdminPanel from "../module/main/AdminPanel";
import Profile from "../module/main/Profile";

const router = createBrowserRouter([
  {
    path: "/",
    element: <AuthLayout />,
    children: [
      /**
       * @route /
       * @access guests
       * @description Show login or redirect signed-in users to the shop.
       */
      { index: true, element: <LoginPage /> },
      /**
       * @route /register
       * @access guests
       * @description Show registration or redirect signed-in users to the shop.
       */
      { path: "register", element: <Register /> },
    ],
  },
  {
    element: <MainLayout />,
    children: [
      /**
       * @route /home
       * @access public
       * @description Redirect the previous home URL to the shop.
       */
      { path: "home", element: <Navigate to="/shop" replace /> },
      /**
       * @route /shop
       * @access public
       * @description Browse and search published products.
       */
      { path: "shop", element: <Shop /> },
      /**
       * @route /shop/:id
       * @access public
       * @description Show product details and stock by size.
       */
      { path: "shop/:id", element: <ProductDetails /> },
      {
        element: <ProtectedRoutes roles={["admin"]} />,
        children: [
          /**
           * @route /admin
           * @access admin
           * @description View the admin's published products and start a new listing.
           */
          { path: "admin", element: <AdminPanel /> },
        ],
      },
      {
        element: <ProtectedRoutes roles={["seller", "admin"]} />,
        children: [
          /**
           * @route /shop/new
           * @access seller or admin
           * @description Create a product.
           */
          { path: "shop/new", element: <ProductForm /> },
          /**
           * @route /shop/:id/edit
           * @access seller or admin who owns the product
           * @description Edit a product after verifying ownership.
           */
          { path: "shop/:id/edit", element: <EditProduct /> },
        ],
      },
      {
        element: <ProtectedRoutes />,
        children: [
          /**
           * @route /profile
           * @access authenticated
           * @description Show account details and logout.
           */
          { path: "profile", element: <Profile /> },
          /**
           * @route /cart
           * @access authenticated
           * @description Manage cart items and run a Razorpay test checkout.
           */
          { path: "cart", element: <Cart /> },
        ],
      },
      /**
       * @route *
       * @access public
       * @description Redirect unknown paths to the shop.
       */
      { path: "*", element: <Navigate to="/shop" replace /> },
    ],
  },
]);
export default router;
