export default function AdminPage({ title, action, children }) {
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold wrap-break-word text-primary">
          {title}
        </h1>
        {action}
      </div>
      {children}
    </>
  );
}
