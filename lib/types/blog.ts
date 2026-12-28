export type BlogStatus = "draft" | "published";

/** A loose Tiptap JSON node, as stored in `content`. */
export type TiptapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  text?: string;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
};

export type TiptapDoc = {
  type: "doc";
  content?: TiptapNode[];
};

/** The full article, as returned by `GET /admin/blog/:id`. */
export type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  coverImage?: string;
  content: TiptapDoc;
  author: string;
  seoTitle?: string;
  seoDescription?: string;
  status: BlogStatus;
  publishedAt?: string;
  createdAt?: string;
  updatedAt?: string;
};

/** The list row, without the document. */
export type BlogPostSummary = Omit<BlogPost, "content">;

export type BlogPostPayload = {
  title: string;
  slug?: string;
  excerpt: string;
  category: string;
  coverImage?: string;
  author?: string;
  seoTitle?: string;
  seoDescription?: string;
  status: BlogStatus;
  publishedAt?: string;
  content: TiptapDoc;
};

export type BlogPostUpdatePayload = Partial<BlogPostPayload>;

export type BlogPostStatusPayload = {
  status: BlogStatus;
};

export type BlogPostResponse = {
  success: boolean;
  post: BlogPost;
};

export type BlogPostsResponse = {
  success: boolean;
  posts: BlogPostSummary[];
};

/** Blog form values — strings for text inputs, a doc for content. */
export type BlogFormValues = {
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  coverImage: string;
  author: string;
  seoTitle: string;
  seoDescription: string;
  status: BlogStatus;
  content: TiptapDoc;
};
