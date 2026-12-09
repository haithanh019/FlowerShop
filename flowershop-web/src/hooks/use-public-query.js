"use client";

import { useQuery } from "@tanstack/react-query";
import { publicQueryOptions } from "@/lib/query/public-query";

export function usePublicQuery(key, options) {
  return useQuery(publicQueryOptions(key, options));
}
