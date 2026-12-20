import { getButtonClasses } from "./button-styles";
import Spinner from "./spinner";

export default function Button({
  children,
  variant,
  size,
  type = "button",
  loading = false,
  disabled = false,
  className,
  ...props
}) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={getButtonClasses({ variant, size, className })}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  );
}
