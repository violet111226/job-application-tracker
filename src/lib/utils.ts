import type { ApplicationStatus } from "@/types/application";

export function getLocalDateString() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDate(value: string) {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
}

export function formatSalary(
  min: number | null,
  max: number | null,
  currency: string,
) {
  if (!min && !max) return "Not listed";
  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "PHP",
    maximumFractionDigits: 0,
  });
  if (min && max) return `${formatter.format(min)} - ${formatter.format(max)}`;
  return formatter.format(min ?? max ?? 0);
}

export function statusLabel(status: ApplicationStatus) {
  return status;
}
