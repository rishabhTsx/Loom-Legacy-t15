import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../hooks/auth.hook";
import { getErrors } from "../api/axiosInstance";

function AuthField({ name, label, type = "text", autoComplete, error }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <div className="relative">
        <input
          className="field pr-12"
          id={name}
          name={name}
          required
          autoComplete={autoComplete}
          placeholder={type === "email" ? "your@email.com" : label}
          type={visible ? "text" : type}
          aria-invalid={!!error}
          aria-describedby={error ? name + "-error" : undefined}
        />
        {type === "password" && (
          <button
            type="button"
            aria-label={(visible ? "Hide " : "Show ") + label}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#d0ad76]"
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" id={name + "-error"} className="error">
          {error}
        </p>
      )}
    </div>
  );
}

const AuthForm = ({ registering = false }) => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [errors, setErrors] = useState({});
  const [pending, setPending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setErrors({});
    try {
      if (registering) {
        await register(values);
        toast.success("Registered successfully. Please log in.");
        navigate("/");
      } else {
        await login(values);
        toast.success("Logged in successfully");
      }
    } catch (error) {
      setErrors(
        Object.fromEntries(
          getErrors(error).map(({ field, message }) => [
            field in values ? field : "form",
            message,
          ]),
        ),
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="mx-auto max-w-[528px] px-6 py-14">
      <div className="mb-7 flex items-center gap-4">
        <span className="eyebrow">
          {registering ? "New user" : "Atelier registry"}
        </span>
        <span className="h-px w-12 bg-[#50483d]" />
        <span className="label">No. {registering ? "05" : "04"}</span>
      </div>
      <h1 className="headline">
        {registering ? "Begin your" : "Welcome"}
        <br />
        <em>{registering ? "legacy." : "back."}</em>
      </h1>
      <p className="mb-9 mt-6 max-w-sm text-sm leading-6 text-[#aaa49c]">
        {registering
          ? "Create your account and explore the Loom & Legacy collection."
          : "Enter your registry credentials to access your Loom & Legacy account."}
      </p>
      <form className="space-y-6" onSubmit={handleSubmit}>
        {registering && (
          <AuthField
            name="name"
            label="Full name"
            autoComplete="name"
            error={errors.name}
          />
        )}
        <AuthField
          name="email"
          label="Email address"
          type="email"
          autoComplete="email"
          error={errors.email}
        />
        <AuthField
          name="password"
          label="Password"
          type="password"
          autoComplete={registering ? "new-password" : "current-password"}
          error={errors.password}
        />
        {registering && (
          <AuthField
            name="confirmPassword"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            error={errors.confirmPassword}
          />
        )}
        {errors.form && (
          <p role="alert" className="error">
            {errors.form}
          </p>
        )}
        <button type="submit" disabled={pending} className="primary w-full">
          {pending
            ? "Please wait…"
            : registering
              ? "Register"
              : "Enter the archive"}
          <ArrowRight size={16} />
        </button>
      </form>
      <div className="mt-9 border-t border-white/10 pt-6 text-center">
        <p className="label">
          {registering ? "Already a member?" : "New to the archive?"}
        </p>
        <Link
          className="eyebrow underline underline-offset-4"
          to={registering ? "/" : "/register"}
        >
          {registering ? "Login" : "Register now"}
        </Link>
      </div>
      <div className="mt-10 flex justify-between text-[9px] uppercase tracking-[0.18em] text-stone-500">
        <span>Authenticity</span>
        <span>Affordably Premium</span>
      </div>
    </main>
  );
};
export default AuthForm;
