"use client";

import { useEffect, useState } from "react";
import { useIsFetching } from "@tanstack/react-query";
import Icon from "@/components/ui/icon";
import { SITE } from "@/constants/site";
import { useAuth } from "@/providers/auth-provider";
import { cn } from "@/utils/cn";

// Some requests start only when another one has answered, so a short silence is not the end yet.
const QUIET_MS = 150;
// Slower than this, the page shows what it has, with the loading states of its parts.
const LIMIT_MS = 5000;
const FADE_MS = 300;

const isFirstRead = (query) => query.state.data === undefined;

function isOnScreen(image) {
  const { top, bottom, width } = image.getBoundingClientRect();
  return width > 0 && bottom > 0 && top < window.innerHeight;
}

async function picturesAndFonts() {
  const pictures = [...document.images].filter((image) => !image.complete && isOnScreen(image));
  await Promise.all([
    document.fonts?.ready,
    ...pictures.map(
      (image) =>
        new Promise((resolve) => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", resolve, { once: true });
        }),
    ),
  ]);
}

// Covers a newly opened or reloaded page until its parts are there, so that they appear together
// and not one after another. It is part of the server's HTML: nothing is seen before it. Later
// pages keep the header, and only a thin line at the top shows that something is still loading.
export default function PageLoader() {
  const { status } = useAuth();
  const isBusy = useIsFetching({ predicate: isFirstRead }) > 0 || status === "loading";
  const [stage, setStage] = useState("loading");

  useEffect(() => {
    if (stage !== "loading" || isBusy) return undefined;
    let current = true;
    const timer = setTimeout(async () => {
      await picturesAndFonts();
      if (current) setStage("leaving");
    }, QUIET_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [stage, isBusy]);

  useEffect(() => {
    if (stage === "gone") return undefined;
    const [next, delay] = stage === "loading" ? ["leaving", LIMIT_MS] : ["gone", FADE_MS];
    const timer = setTimeout(() => setStage(next), delay);
    return () => clearTimeout(timer);
  }, [stage]);

  if (stage === "gone") {
    return (
      isBusy && (
        // Quick reads finish before the line becomes visible.
        <div
          data-page-progress
          className="fixed inset-x-0 top-0 z-40 h-1 animate-appear bg-blush [animation-delay:200ms] [animation-fill-mode:backwards]"
        >
          <div className="page-progress h-full bg-accent" />
        </div>
      )
    );
  }
  return (
    <div
      data-page-loader
      className={cn(
        "page-loader fixed inset-0 z-50 grid place-content-center justify-items-center gap-5 bg-background transition-opacity duration-300 motion-reduce:transition-none",
        stage === "leaving" && "pointer-events-none opacity-0",
      )}
    >
      <p className="flex items-center gap-2 font-display text-3xl font-semibold text-primary">
        <Icon name="flower" className="size-8" />
        {SITE.name}
      </p>
      <div className="h-1.5 w-56 overflow-hidden rounded-full bg-accent/40">
        <div
          className={cn("h-full rounded-full bg-primary", stage === "loading" && "page-progress")}
        />
      </div>
      <p className="text-sm text-muted">Đang tải trang...</p>
    </div>
  );
}
