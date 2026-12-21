import PageTitle from "@/components/ui/page-title";

export default function AdminPage({ title, action, children }) {
  return (
    <>
      <div className="mb-4 flex min-h-11 max-sm:px-2 flex-wrap items-center justify-between gap-3">
        <PageTitle>{title}</PageTitle>
        {action}
      </div>
      {children}
    </>
  );
}
