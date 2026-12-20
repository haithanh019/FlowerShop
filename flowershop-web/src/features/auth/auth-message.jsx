import ButtonLink from "@/components/ui/button-link";

// The result of an account action and where to go next.
export default function AuthMessage({ success = false, href, linkText, children }) {
  return (
    <div className="mt-6 grid gap-4">
      <p
        role={success ? "status" : "alert"}
        className={`rounded-control p-4 text-sm font-medium ${
          success ? "bg-success-soft text-success" : "bg-danger-soft text-danger"
        }`}
      >
        {children}
      </p>
      {href && <ButtonLink href={href}>{linkText}</ButtonLink>}
    </div>
  );
}
