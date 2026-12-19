"use client";

import { useQuery } from "@tanstack/react-query";
import {
  getCategoriesQueryOptions,
  getCategoryByIdQueryOptions,
  getCategoryBySlugQueryOptions,
} from "@/features/categories/category-service";

export function useCategories(options) {
  return useQuery(getCategoriesQueryOptions(options));
}

export function useCategoryById(id) {
  return useQuery(getCategoryByIdQueryOptions(id));
}

export function useCategoryBySlug(slug) {
  return useQuery(getCategoryBySlugQueryOptions(slug));
}
