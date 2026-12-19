export default function InfoPage({ title, intro, sections }) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12"
    >
      <h1 className="font-display text-3xl font-semibold text-primary sm:text-4xl">{title}</h1>
      <p className="mt-3 leading-relaxed text-muted">{intro}</p>
      <div className="mt-8 grid gap-4">
        {sections.map((section) => (
          <section
            key={section.title}
            className="rounded-panel border border-border bg-surface p-5 sm:p-6"
          >
            <h2 className="font-semibold text-foreground">{section.title}</h2>
            <div className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
              {section.content}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
