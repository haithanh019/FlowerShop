import { SITE } from "@/constants/site";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-bold">{SITE.name}</h1>
      <p className="mt-4">{SITE.description}</p>
      <p className="mt-2 text-sm text-gray-600">
        Frontend — Project Foundation
      </p>
    </main>
  );
}
