import { useState } from "react";
import { NavLink } from "react-router";
import { LayoutDashboard, Plus, ShoppingBag, UserRound } from "lucide-react";
import { useAuth } from "../hooks/auth.hook";

const Navbar = () => {
  const [logoFailed, setLogoFailed] = useState(false);
  const { user, isAuthLoading } = useAuth();
  return (
    <header className="border-b border-white/10 bg-[#121216]">
      <nav className="mx-auto flex min-h-20 max-w-7xl flex-wrap items-center gap-x-3 sm:gap-x-5 gap-y-3 px-5 py-4 md:px-10">
        <NavLink
          to="/shop"
          className="mr-auto flex items-center gap-2 font-serif text-lg tracking-tight sm:text-2xl"
        >
          {!logoFailed ? (
            <img
              className="w-9 sm:w-12"
              src="https://ik.imagekit.io/udeluwj7a/COHORT-3.0/Loom&Legacy/LOGO-removebg-preview.png"
              alt=""
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <svg
              width="34"
              height="34"
              viewBox="0 0 40 40"
              fill="none"
              stroke="#d3ad75"
              strokeWidth="1.4"
              aria-hidden="true"
            >
              <path d="M20 1 39 20 20 39 1 20Z M10 11v17h15 M15 6v17h15 M21 6v12h11 M10 15h20v14 M10 20h15v14" />
            </svg>
          )}
          Loom &amp; Legacy
        </NavLink>
        <NavLink to="/shop" end className="nav-link">
          Shop
        </NavLink>
        {!isAuthLoading && (
          <>
            {user?.role === "admin" && (
              <NavLink
                to="/admin"
                className="nav-link flex items-center gap-2 max-sm:order-last max-sm:w-full"
              >
                <LayoutDashboard size={16} aria-hidden="true" />
                Admin Panel
              </NavLink>
            )}
            {user?.role === "seller" && (
              <NavLink
                to="/shop/new"
                className="nav-link flex items-center gap-1 max-sm:order-last max-sm:w-full"
              >
                <Plus size={15} />
                Add product
              </NavLink>
            )}
            {user && (
              <NavLink to="/cart" aria-label="Cart" className="nav-link">
                <ShoppingBag size={20} />
              </NavLink>
            )}
            {user ? (
              <NavLink
                to="/profile"
                aria-label="Profile"
                className="rounded-full bg-[#e0c293] p-2 text-[#28231d]"
              >
                <UserRound size={17} />
              </NavLink>
            ) : (
              <NavLink className="nav-link" to="/">
                Login
              </NavLink>
            )}
          </>
        )}
      </nav>
    </header>
  );
};
export default Navbar;
