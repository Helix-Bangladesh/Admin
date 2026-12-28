import { slugify } from "@/lib/utils";
import type {
  BlogFormValues,
  BlogPost,
  BlogPostPayload,
  BlogPostUpdatePayload,
  TiptapDoc,
} from "@/lib/types/blog";

export const BLOG_TITLE_MAX_CHARS = 160;
export const BLOG_EXCERPT_MAX_CHARS = 300;
export const BLOG_CATEGORY_MAX_CHARS = 60;
export const BLOG_AUTHOR_MAX_CHARS = 80;
export const BLOG_SEO_TITLE_MAX_CHARS = 70;
export const BLOG_SEO_DESCRIPTION_MAX_CHARS = 200;

const EMPTY_DOC: TiptapDoc = { type: "doc", content: [] };

export function emptyBlogFormValues(): BlogFormValues {
  return {
    title: "",
    slug: "",
    excerpt: "",
    category: "",
    coverImage: "",
    author: "Helix Editorial",
    seoTitle: "",
    seoDescription: "",
    status: "draft",
    content: EMPTY_DOC,
  };
}

const asString = (value: unknown): string => (typeof value === "string" ? value : "");

const asDoc = (value: unknown): TiptapDoc =>
  value && typeof value === "object" && (value as TiptapDoc).type === "doc"
    ? (value as TiptapDoc)
    : EMPTY_DOC;

/** Map a fetched article back to the form. Never reads empty content over saved data. */
export function blogToFormValues(post: BlogPost): BlogFormValues {
  return {
    title: asString(post.title),
    slug: asString(post.slug),
    excerpt: asString(post.excerpt),
    category: asString(post.category),
    coverImage: asString(post.coverImage),
    author: asString(post.author) || "Helix Editorial",
    seoTitle: asString(post.seoTitle),
    seoDescription: asString(post.seoDescription),
    status: post.status === "published" ? "published" : "draft",
    content: asDoc(post.content),
  };
}

export function validateBlogForm(values: BlogFormValues): string[] {
  const errors: string[] = [];

  if (!values.title.trim()) errors.push("Title is required.");
  if (values.title.length > BLOG_TITLE_MAX_CHARS) {
    errors.push(`Title must be ${BLOG_TITLE_MAX_CHARS} characters or fewer.`);
  }

  if (!values.excerpt.trim()) errors.push("Excerpt is required.");
  if (values.excerpt.length > BLOG_EXCERPT_MAX_CHARS) {
    errors.push(`Excerpt must be ${BLOG_EXCERPT_MAX_CHARS} characters or fewer.`);
  }

  if (!values.category.trim()) errors.push("Category is required.");
  if (values.category.length > BLOG_CATEGORY_MAX_CHARS) {
    errors.push(`Category must be ${BLOG_CATEGORY_MAX_CHARS} characters or fewer.`);
  }

  if (values.slug.trim()) {
    // Unicode-aware: Bangla letters and vowel signs are valid slug characters.
    if (!/^[\p{L}\p{N}\p{M}]+(?:-[\p{L}\p{N}\p{M}]+)*$/u.test(values.slug.trim())) {
      errors.push("Slug may only contain letters, numbers and hyphens.");
    }
  }

  if (values.author.length > BLOG_AUTHOR_MAX_CHARS) {
    errors.push(`Author must be ${BLOG_AUTHOR_MAX_CHARS} characters or fewer.`);
  }

  if (values.seoTitle.length > BLOG_SEO_TITLE_MAX_CHARS) {
    errors.push(`SEO title must be ${BLOG_SEO_TITLE_MAX_CHARS} characters or fewer.`);
  }

  if (values.seoDescription.length > BLOG_SEO_DESCRIPTION_MAX_CHARS) {
    errors.push(`SEO description must be ${BLOG_SEO_DESCRIPTION_MAX_CHARS} characters or fewer.`);
  }

  const contentLength = values.content?.content?.length ?? 0;
  if (contentLength === 0) {
    errors.push("Article content is required.");
  }

  return errors;
}

export function formValuesToPayload(values: BlogFormValues): BlogPostPayload {
  const slug = values.slug.trim() || slugify(values.title);

  return {
    title: values.title.trim(),
    slug: slug || undefined,
    excerpt: values.excerpt.trim(),
    category: values.category.trim(),
    coverImage: values.coverImage.trim() || undefined,
    author: values.author.trim() || undefined,
    seoTitle: values.seoTitle.trim() || undefined,
    seoDescription: values.seoDescription.trim() || undefined,
    status: values.status,
    content: values.content,
  };
}

export function formValuesToUpdatePayload(values: BlogFormValues): BlogPostUpdatePayload {
  const payload = formValuesToPayload(values);
  return payload as BlogPostUpdatePayload;
}
