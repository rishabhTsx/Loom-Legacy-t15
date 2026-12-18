import { useState } from "react";
import { Link } from "react-router";
import { LogOut } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../hooks/auth.hook";

const Profile = () => {
  const { user, logout } = useAuth();
  const [pending, setPending] = useState(false);
  async function handleLogout() {
    setPending(true);
    try {
      await logout();
      toast.success("Logged out successfully");
    } catch {
      toast.error("Could not log out. Please try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="page max-w-3xl">
      <p className="eyebrow">
        {user.role === "user" ? "Customer" : user.role} account
      </p>
      <h1 className="headline">{user.name}</h1>
      <p className="mt-4 break-all text-stone-400">{user.email}</p>
      <div className="mt-10 flex flex-wrap gap-4 border-t border-white/10 pt-8">
        <Link className="primary" to="/shop">
          Browse collection
        </Link>
        <button className="secondary" disabled={pending} onClick={handleLogout}>
          <LogOut size={16} />
          Log out
        </button>
      </div>
    </main>
  );
};
export default Profile;
