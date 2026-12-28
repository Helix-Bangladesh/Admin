"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Upload } from "lucide-react";
import { formatApiError } from "@/lib/api-errors";
import { addAdminToast } from "@/lib/admin-toast";
import { slugify } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/rich-text-editor";
import { optimizeImageFile } from "@/lib/image-optimizer";
import { uploadMediaImage } from "@/services/media.service";
import { useCreateBlogPost, useUpdateBlogPost } from "@/hooks/use-blog";
import {
  BLOG_EXCERPT_MAX_CHARS,
  BLOG_SEO_DESCRIPTION_MAX_CHARS,
  BLOG_SEO_TITLE_MAX_CHARS,
  BLOG_TITLE_MAX_CHARS,
  blogToFormValues,
  emptyBlogFormValues,
  formValuesToPayload,
  formValuesToUpdatePayload,
  validateBlogForm,
} from "@/lib/blog-form";
import type { BlogFormValues, BlogPost } from "@/lib/types/blog";

const inputClass =
  "flex h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-none outline-none transition-colors placeholder:text-muted-foreground focus:border-[#eadfc8] focus:ring-2 focus:ring-[#eadfc8]/25";

const textareaClass =
  "min-h-[90px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-none outline-none transition-colors placeholder:text-muted-foreground focus:border-[#eadfc8] focus:ring-2 focus:ring-[#eadfc8]/25";

type BlogEditorProps = {
  mode: "create" | "edit";
  post?: BlogPost;
};

export function BlogEditor({ mode, post }: BlogEditorProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [values, setValues] = useState<BlogFormValues>(() =>
    post ? blogToFormValues(post) : emptyBlogFormValues(),
  );
  const [error, setError] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(Boolean(post?.slug));
  const [isCoverUploading, setIsCoverUploading] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const isMountedRef = useRef(true);
  const isSavingRef = useRef(false);
  const isDirtyRef = useRef(false);

  const createMutation = useCreateBlogPost();
  const updateMutation = useUpdateBlogPost();

  const isSaving = createMutation.isPending || updateMutation.isPending;

  const updateField = (field: keyof BlogFormValues, value: BlogFormValues[keyof BlogFormValues]) => {
    setValues((current) => {
      const next = { ...current, [field]: value };

      if (field === "title" && !slugTouched) {
        next.slug = slugify(String(value));
      }

      return next;
    });
    isDirtyRef.current = true;
    if (error) setError(null);
  };

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Warn before losing unsaved work — only when there IS unsaved work.
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (!isDirtyRef.current || isSavingRef.current) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;

    const validationErrors = validateBlogForm(values);
    if (validationErrors.length > 0) {
      setError(validationErrors.map((message) => `• ${message}`).join("\n"));
      return;
    }

    isSavingRef.current = true;
    setError(null);

    try {
      if (mode === "create") {
        await createMutation.mutateAsync(formValuesToPayload(values));
        addAdminToast("Article created successfully");
      } else if (post) {
        await updateMutation.mutateAsync({
          id: post.id,
          payload: formValuesToUpdatePayload(values),
        });
        addAdminToast("Article updated successfully");
      }

      await queryClient.invalidateQueries({ queryKey: ["admin-blog-posts"] });
      isDirtyRef.current = false;
      router.push("/blog");
    } catch (requestError) {
      setError(formatApiError(requestError, "Unable to save the article."));
    } finally {
      isSavingRef.current = false;
      if (isMountedRef.current) {
        // no-op: state not needed after navigation
      }
    }
  };

  const onCoverUpload = async (file: File) => {
    setIsCoverUploading(true);
    setCoverError(null);

    try {
      const optimized = await optimizeImageFile(file);
      const uploaded = await uploadMediaImage(optimized.file, "article");

      if (!uploaded.url) {
        throw new Error("Upload succeeded but no URL was returned.");
      }

      updateField("coverImage", uploaded.url);
    } catch (uploadError) {
      setCoverError(uploadError instanceof Error ? uploadError.message : "Cover upload failed.");
    } finally {
      setIsCoverUploading(false);
    }
  };

  const contentReady = mode === "create" || Boolean(post);

  const header = useMemo(
    () => ({
      title: mode === "create" ? "New Article" : "Edit Article",
      description:
        mode === "create"
          ? "Write an article with the rich-text editor."
          : "Update the article. Published changes go live immediately.",
      submit: mode === "create" ? "Create Article" : "Save Changes",
    }),
    [mode],
  );

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold leading-tight tracking-normal text-[#0b0b0c] sm:text-[28px]">
            {header.title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#55555b]">{header.description}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" type="button" onClick={() => router.push("/blog")} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Saving…" : header.submit}
          </Button>
        </div>
      </div>

      {error ? (
        <div className="whitespace-pre-line rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Field label="Title" hint={`${values.title.length}/${BLOG_TITLE_MAX_CHARS}`}>
            <Input
              value={values.title}
              maxLength={BLOG_TITLE_MAX_CHARS}
              onChange={(event) => updateField("title", event.target.value)}
              placeholder="Article title"
            />
          </Field>

          <Field label="Content">
            {contentReady ? (
              <RichTextEditor
                initialContent={values.content}
                onChange={(content) => updateField("content", content)}
              />
            ) : (
              <div className="flex h-40 items-center justify-center rounded-xl border border-border bg-surface text-sm text-muted-foreground">
                Loading article…
              </div>
            )}
          </Field>
        </div>

        <div className="space-y-5">
          <Field
            label="Slug"
            hint={slugTouched ? "Manually set" : "Generated from the title as you type"}
          >
            <Input
              value={values.slug}
              onChange={(event) => {
                setSlugTouched(true);
                updateField("slug", event.target.value.toLowerCase());
              }}
              placeholder="article-slug"
            />
          </Field>

          <Field label={`Excerpt (${values.excerpt.length}/${BLOG_EXCERPT_MAX_CHARS})`}>
            <textarea
              className={textareaClass}
              value={values.excerpt}
              maxLength={BLOG_EXCERPT_MAX_CHARS}
              onChange={(event) => updateField("excerpt", event.target.value)}
              placeholder="A one-sentence summary shown on cards"
            />
          </Field>

          <Field label="Category">
            <Input
              value={values.category}
              onChange={(event) => updateField("category", event.target.value)}
              placeholder="e.g. Routine, Education"
            />
          </Field>

          <Field label="Author">
            <Input
              value={values.author}
              onChange={(event) => updateField("author", event.target.value)}
              placeholder="Helix Editorial"
            />
          </Field>

          <Field label="Status">
            <select
              className={inputClass}
              value={values.status}
              onChange={(event) => updateField("status", event.target.value as BlogFormValues["status"])}
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
            {values.status === "published" && !post?.publishedAt ? (
              <p className="mt-1.5 text-xs text-muted-foreground">
                Publishing sets the publish date for this article.
              </p>
            ) : null}
          </Field>

          <Field label="SEO title">
            <Input
              value={values.seoTitle}
              maxLength={BLOG_SEO_TITLE_MAX_CHARS}
              onChange={(event) => updateField("seoTitle", event.target.value)}
              placeholder={`Defaults to the article title (${values.seoTitle.length}/${BLOG_SEO_TITLE_MAX_CHARS})`}
            />
          </Field>

          <Field label="SEO description">
            <textarea
              className={textareaClass}
              value={values.seoDescription}
              maxLength={BLOG_SEO_DESCRIPTION_MAX_CHARS}
              onChange={(event) => updateField("seoDescription", event.target.value)}
              placeholder="Defaults to the excerpt"
            />
          </Field>

          <Field label="Cover image">
            <div className="space-y-2">
              <Input
                value={values.coverImage}
                onChange={(event) => updateField("coverImage", event.target.value)}
                placeholder="https://ik.imagekit.io/…"
              />
              <input
                ref={coverInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void onCoverUpload(file);
                  event.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => coverInputRef.current?.click()}
                disabled={isCoverUploading}
              >
                {isCoverUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {isCoverUploading ? "Uploading…" : "Upload cover"}
              </Button>
              {coverError ? <p className="text-xs text-red-600">{coverError}</p> : null}
            </div>
          </Field>
        </div>
      </div>
    </form>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label className="text-sm font-medium text-foreground">{label}</label>
        {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}
