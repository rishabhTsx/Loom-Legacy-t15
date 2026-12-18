import { Navigate, Outlet } from "react-router";
import { useAuth } from "../hooks/auth.hook";
import Navbar from "../components/Navbar";

const AuthLayout = () => {
  const { isAuthenticated, isAuthLoading } = useAuth();
  if (isAuthLoading) return <p className="notice">Checking your session…</p>;
  if (isAuthenticated) return <Navigate to="/shop" replace />;
  return (
    <>
      <Navbar />
      <Outlet />
    </>
  );
};
export default AuthLayout;
