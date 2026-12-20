import PageTitle from "@/components/ui/page-title";

export default function InfoPage({ title, intro, sections }) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12"
    >
      <PageTitle>{title}</PageTitle>
      <p className="mt-4 text-lg leading-relaxed text-muted">{intro}</p>
      <div className="mt-8 divide-y divide-border border-y border-border">
        {sections.map((section) => (
          <section
            key={section.title}
            className="grid gap-2 py-6 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-8"
          >
            <h2 className="font-display text-xl font-semibold text-foreground">{section.title}</h2>
            <div className="leading-relaxed text-muted">{section.content}</div>
          </section>
        ))}
      </div>
    </main>
  );
}
