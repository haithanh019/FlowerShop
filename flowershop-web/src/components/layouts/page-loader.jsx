"use client";

import { useEffect, useReducer, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Brand from "@/components/common/brand";
import { useAuth } from "@/providers/auth-provider";
import { cn } from "@/utils/cn";

// Some requests start only when another one has answered, so a short silence is not the end yet.
const QUIET_MS = 40;
// Slower than this, the page shows what it has, with the loading states of its parts.
const LIMIT_MS = 2500;
const FADE_MS = 150;

// The page itself has arrived once this runs. Every other task is something the page still waits
// for: the session, each first read of data, each picture on the screen and the fonts. "media" is
// the last look for pictures and fonts, so that the bar is not full before they are known.
const START = {
  tasks: new Map([
    ["page", true],
    ["media", false],
  ]),
  shown: 0,
  share: 0,
};

// A task counts once and stays done. share is the part of the tasks that are finished. shown is the
// highest share so far: the cover does not go back when a new task joins, and as its last task is
// the look for pictures and fonts, it is only full when the page is.
export function trackTask(state, { key, done }) {
  if (key === undefined) return { tasks: new Map(), shown: 0, share: 0 };
  const known = state.tasks.get(key);
  if (known || (known === false && !done) || (known === undefined && done)) return state;
  const tasks = new Map(state.tasks).set(key, done);
  const share = [...tasks.values()].filter(Boolean).length / tasks.size;
  return { tasks, shown: Math.max(state.shown, share), share };
}

function isOnScreen(image) {
  const { top, bottom, width } = image.getBoundingClientRect();
  return width > 0 && bottom > 0 && top < window.innerHeight;
}

// Adds the pictures and fonts still loading and reports whether there were any.
function trackMedia(track) {
  const pictures = [...document.images].filter((image) => !image.complete && isOnScreen(image));
  for (const image of pictures) {
    const key = `image:${image.currentSrc || image.src}`;
    track({ key, done: false });
    const finish = () => track({ key, done: true });
    image.addEventListener("load", finish, { once: true });
    image.addEventListener("error", finish, { once: true });
  }
  const fontsLoading = document.fonts?.status === "loading";
  if (fontsLoading) {
    track({ key: "fonts", done: false });
    void document.fonts.ready.then(() => track({ key: "fonts", done: true }));
  }
  return pictures.length > 0 || fontsLoading;
}

function useLoadTasks() {
  const client = useQueryClient();
  const { status } = useAuth();
  const [state, track] = useReducer(trackTask, START);

  useEffect(() => {
    track({ key: "session", done: status !== "loading" });
  }, [status]);

  useEffect(() => {
    const cache = client.getQueryCache();
    // Only first reads: a page with data already shows it while a newer copy is fetched.
    const see = ({ queryHash, state: query }) => {
      if (query.fetchStatus === "fetching" && query.data === undefined) {
        track({ key: queryHash, done: false });
      } else if (query.fetchStatus === "idle") {
        track({ key: queryHash, done: true });
      }
    };
    cache.getAll().forEach(see);
    // The cache also reports while another component renders, and React allows no update then.
    return cache.subscribe(({ query }) => void Promise.resolve(query).then(see));
  }, [client]);

  const pending = [...state.tasks.values()].filter((done) => !done).length;
  // What the page waits for besides the last look for pictures and fonts.
  const waiting = pending - (state.tasks.get("media") === false ? 1 : 0);
  return { pending, waiting, progress: state.shown, share: state.share, track };
}

function Bar({ progress, className }) {
  return (
    <div
      className={cn("h-full origin-left transition-transform duration-200", className)}
      style={{ transform: `scaleX(${progress})` }}
    />
  );
}

// Covers a newly opened or reloaded page until its parts are there, so that they appear together
// and not one after another. It is part of the server's HTML: nothing is seen before it. Later
// pages keep the header, and only a thin line at the top shows that something is still loading.
// Both bars show the share of finished tasks, not a guess from the time passed.
export default function PageLoader() {
  const { pending, waiting, progress, share, track } = useLoadTasks();
  // "late" once the time limit has passed, "gone" once the cover has faded out.
  const [stage, setStage] = useState("loading");
  const leaving = stage === "late" || (stage === "loading" && pending === 0);

  useEffect(() => {
    if (stage === "gone" || waiting > 0) return undefined;
    const timer = setTimeout(() => {
      if (!trackMedia(track)) track({ key: "media", done: true });
    }, QUIET_MS);
    return () => clearTimeout(timer);
  }, [stage, waiting, track]);

  useEffect(() => {
    if (stage === "gone") return undefined;
    const [next, delay] = leaving ? ["gone", FADE_MS] : ["late", LIMIT_MS];
    const timer = setTimeout(() => setStage(next), delay);
    return () => clearTimeout(timer);
  }, [stage, leaving]);

  // After the first page every batch of reads is counted on its own.
  useEffect(() => {
    if (stage === "gone" && waiting === 0) track({});
  }, [stage, waiting, track]);

  if (stage === "gone") {
    return (
      waiting > 0 && (
        // Quick reads finish before the line becomes visible.
        <div
          data-page-progress
          className="fixed inset-x-0 top-0 z-40 h-1 animate-appear bg-blush [animation-delay:200ms] [animation-fill-mode:backwards]"
        >
          {/* Reads that start when others answer can lower the share: the line tells the truth. */}
          <Bar progress={share} className="bg-primary" />
        </div>
      )
    );
  }
  // A page that opens after the time limit still shows how far it got.
  const percent = Math.round((pending === 0 ? 1 : progress) * 100);
  return (
    <div
      data-page-loader
      className={cn(
        "page-loader fixed inset-0 z-50 grid place-content-center justify-items-center gap-5 bg-background transition-opacity duration-150 motion-reduce:transition-none",
        leaving && "pointer-events-none opacity-0",
      )}
    >
      <p className="flex flex-col items-center gap-3 font-display text-3xl font-semibold text-primary">
        <Brand className="size-20" />
      </p>
      <div
        role="progressbar"
        aria-label="Đang tải trang"
        aria-valuenow={percent}
        className="h-1.5 w-56 overflow-hidden rounded-full bg-accent/40"
      >
        <Bar progress={percent / 100} className="rounded-full bg-primary" />
      </div>
      <p className="text-sm text-muted">Đang tải trang... {percent}%</p>
    </div>
  );
}
