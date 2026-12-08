import { notFound } from "next/navigation";
import DataStatePreview from "@/components/common/data-state-preview";
import FeedbackPreview from "@/components/common/feedback-preview";
import FormPreview from "@/components/common/form-preview";
import { SITE } from "@/constants/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Design System Preview", robots: { index: false, follow: false } };

export default function DesignSystemPreviewPage() {
  if (process.env.FLOWERSHOP_UI_PREVIEW !== "1") notFound();
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <section className="rounded-panel border border-border bg-surface p-6 shadow-panel sm:p-10">
        <span className="inline-block rounded-full bg-accent px-3 py-1 text-sm font-medium text-on-accent">
          Design System
        </span>
        <h1 className="mt-4 font-display text-4xl font-semibold text-primary sm:text-5xl">
          {SITE.name}
        </h1>
        <p className="mt-4 text-lg">{SITE.description}</p>
        <p className="mt-2 text-sm text-muted">Frontend — Project Foundation</p>
      </section>
      <FormPreview />
      <FeedbackPreview />
      <DataStatePreview />
    </main>
  );
}
