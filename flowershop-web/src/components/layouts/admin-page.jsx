import PageTitle from "@/components/ui/page-title";

export default function AdminPage({ title, action, children }) {
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <PageTitle className="sm:text-4xl!">{title}</PageTitle>
        {action}
      </div>
      {children}
    </>
  );
}
