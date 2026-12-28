export type AdminNavChild = {
  label: string;
  href: string;
};

export type AdminNavItem = {
  label: string;
  href: string;
  /** Sub-items render as an expandable group under the parent entry. */
  children?: AdminNavChild[];
};

export type EmptyStateProps = {
  title: string;
  description: string;
};
