"use client";

import { useQuery } from "@tanstack/react-query";
import {
  getAllCategoriesQueryOptions,
  getCategoriesQueryOptions,
  getCategoryByIdQueryOptions,
  getCategoryBySlugQueryOptions,
} from "@/features/categories/category-service";

export function useCategories(options) {
  return useQuery(getCategoriesQueryOptions(options));
}

export function useAllCategories() {
  return useQuery(getAllCategoriesQueryOptions());
}

export function useCategoryById(id) {
  return useQuery(getCategoryByIdQueryOptions(id));
}

// initialData comes from the server render; undefined means the browser loads the category itself.
export function useCategoryBySlug(slug, initialData) {
  return useQuery({ ...getCategoryBySlugQueryOptions(slug), initialData });
}
