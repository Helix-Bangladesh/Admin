const EMPTY_DATE = "—";

export const formatCubexoDateTime = (value: string | null | undefined): string => {
  if (!value) return EMPTY_DATE;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return EMPTY_DATE;
  return date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
};

/** Purchase and warranty dates are calendar dates stored at UTC midnight. */
export const formatCubexoDate = (value: string | null | undefined): string => {
  if (!value) return EMPTY_DATE;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return EMPTY_DATE;
  return date.toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" });
};

export const cubexoDateInputValue = (value: string | null | undefined): string => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

export const formatCubexoFileSize = (bytes: number): string => {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
};
