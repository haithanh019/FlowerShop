import Icon from "@/components/ui/icon";
import PageTitle from "@/components/ui/page-title";

// A whole page that only says what happened and where to go next.
export default function MessagePage({ title, text, icon = "flower", role, children }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-2xl content-center px-4 py-12 text-center sm:px-6">
      <section
        role={role}
        className="grid justify-items-center gap-5 rounded-control bg-surface px-4 py-12 shadow-panel sm:px-10"
      >
        <span className="grid size-24 place-items-center rounded-full bg-blush text-primary">
          <Icon name={icon} className="size-11" />
        </span>
        <PageTitle>{title}</PageTitle>
        <p className="max-w-md text-muted">{text}</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">{children}</div>
      </section>
    </main>
  );
}
