import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Joins class names, and merges the Tailwind classes that conflict.
 *
 * This is the `cn` helper of shadcn/ui. The registry now imports `cn` from the
 * `cn` package. Rapido keeps the older `clsx` and `tailwind-merge` version.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
