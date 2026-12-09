// Public, non-sensitive layout fixture only. Replace with protected features later.
export default function AdminPlaceholder({ title, children }) {
  return (
    <div className="min-w-0 rounded-panel border border-border bg-surface p-5 shadow-panel sm:p-8">
      <h1 className="font-display text-3xl font-semibold wrap-break-word text-primary">{title}</h1>
      <p className="mt-3 text-sm text-muted">Chức năng quản trị đang được phát triển.</p>
      {children}
    </div>
  );
}
