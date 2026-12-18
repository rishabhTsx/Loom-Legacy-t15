import { Navigate, Outlet } from "react-router";
import { useAuth } from "../hooks/auth.hook";

const ProtectedRoutes = ({ roles }) => {
  const { isAuthLoading, user } = useAuth();
  if (isAuthLoading) return <p className="notice">Checking your session…</p>;
  if (!user) return <Navigate to="/" replace />;
  if (roles && !roles.includes(user.role))
    return <Navigate to="/shop" replace />;
  return <Outlet />;
};
export default ProtectedRoutes;
