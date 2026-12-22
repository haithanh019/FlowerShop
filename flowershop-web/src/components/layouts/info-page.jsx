import SectionTitle from "@/components/ui/section-title";
import PageTitle from "@/components/ui/page-title";

export default function InfoPage({ title, intro, sections }) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto grid w-full max-w-5xl gap-3 px-2 py-4 sm:gap-4 sm:px-6 sm:py-6"
    >
      <header className="rounded-control bg-surface p-4 sm:p-6">
        <PageTitle>{title}</PageTitle>
        <p className="mt-2 leading-relaxed text-muted">{intro}</p>
      </header>
      <div className="divide-y divide-border rounded-control bg-surface px-4 sm:px-6">
        {sections.map((section) => (
          <section
            key={section.title}
            className="grid gap-2 py-6 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-8"
          >
            <SectionTitle>{section.title}</SectionTitle>
            <div className="leading-relaxed text-muted">{section.content}</div>
          </section>
        ))}
      </div>
    </main>
  );
}
