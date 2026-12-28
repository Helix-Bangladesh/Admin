"use client";

/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState } from "react";
import { useEditor, EditorContent, NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Eraser,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Pilcrow,
  Quote,
  Redo,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { optimizeImageFile } from "@/lib/image-optimizer";
import { uploadMediaImage } from "@/services/media.service";
import type { TiptapDoc } from "@/lib/types/blog";

type ImageNodeViewProps = {
  node: { attrs: Record<string, unknown> };
  updateAttributes: (attrs: Record<string, unknown>) => void;
  selected: boolean;
  deleteNode: () => void;
};

const text = (value: unknown): string => (typeof value === "string" ? value : "");

/** The image node renders a real <img> plus editable alt/caption fields. */
function ArticleImageView({ node, updateAttributes, selected, deleteNode }: ImageNodeViewProps) {
  const attrs = node.attrs;
  const src = text(attrs.src);

  return (
    <NodeViewWrapper
      className={cn(
        "my-5",
        selected && "rounded-xl ring-2 ring-[#eadfc8]/70",
      )}
    >
      <div
        contentEditable={false}
        className="space-y-2 rounded-xl border border-border bg-background p-3"
      >
        {src ? (
          <img
            src={src}
            alt={text(attrs.alt)}
            className="mx-auto max-h-[420px] w-auto max-w-full rounded-lg object-contain"
          />
        ) : (
          <div className="flex h-24 items-center justify-center rounded-lg bg-[#0b0b0c]/[0.04] text-sm text-muted-foreground">
            No image
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          <input
            type="text"
            defaultValue={text(attrs.alt)}
            placeholder="Alt text (for screen readers)"
            onBlur={(event) => updateAttributes({ alt: event.target.value })}
            className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-[#eadfc8] focus:ring-2 focus:ring-[#eadfc8]/25"
          />
          <input
            type="text"
            defaultValue={text(attrs.caption)}
            placeholder="Caption"
            onBlur={(event) => updateAttributes({ caption: event.target.value })}
            className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-[#eadfc8] focus:ring-2 focus:ring-[#eadfc8]/25"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={deleteNode}
            className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600"
          >
            Remove image
          </button>
        </div>
      </div>
    </NodeViewWrapper>
  );
}

/** The core Image extension plus caption, width and height attributes. */
const ArticleImage = Image.extend({
  addAttributes() {
    return {
      src: { default: null },
      alt: { default: null },
      title: { default: null },
      caption: { default: null },
      width: { default: null },
      height: { default: null },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(ArticleImageView);
  },
});

const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    // StarterKit v3 already registers Link and Underline; configuring them here
    // avoids a duplicate-extension warning from registering them twice.
    link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
  }),
  TextStyle,
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  ArticleImage.configure({ inline: false, allowBase64: false }),
];

type RichTextEditorProps = {
  /** The initial document. Read once — later prop changes are the editor's own. */
  initialContent: TiptapDoc;
  onChange: (doc: TiptapDoc) => void;
};

export function RichTextEditor({ initialContent, onChange }: RichTextEditorProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkHref, setLinkHref] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    extensions,
    content: initialContent,
    immediatelyRender: false,
    // Tiptap v3 defaults this to false: the toolbar's `isActive`/`can` reads
    // would then stay on the previous selection, showing formatting as active
    // when the cursor is elsewhere. The toolbar must re-render per transaction.
    shouldRerenderOnTransaction: true,
    onUpdate: ({ editor: instance }) => {
      onChangeRef.current(instance.getJSON() as TiptapDoc);
    },
  });

  const setLink = useCallback(() => {
    if (!editor) return;

    const href = linkHref.trim();
    if (href) {
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    } else {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    }

    setLinkOpen(false);
    setLinkHref("");
  }, [editor, linkHref]);

  const onUploadImage = useCallback(
    async (file: File) => {
      if (!editor) return;

      setIsUploading(true);
      setUploadError(null);

      try {
        const optimized = await optimizeImageFile(file);
        const uploaded = await uploadMediaImage(optimized.file, "article");

        if (!uploaded.url) {
          throw new Error("Upload succeeded but no URL was returned.");
        }

        editor
          .chain()
          .focus()
          .insertContent({
            type: "image",
            attrs: {
              src: uploaded.url,
              alt: uploaded.name ?? "",
              title: uploaded.name ?? "",
              caption: null,
              width: uploaded.width ?? null,
              height: uploaded.height ?? null,
            },
          })
          .run();
      } catch (error) {
        const message = error instanceof Error ? error.message : "Image upload failed.";
        setUploadError(message);
      } finally {
        setIsUploading(false);
      }
    },
    [editor],
  );

  if (!editor) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl border border-border bg-surface text-sm text-muted-foreground">
        Loading editor…
      </div>
    );
  }

  const run = (command: () => boolean) => () => command();

  return (
    // `overflow-clip` (not `overflow-hidden`) preserves the rounded corners while
    // still allowing `position: sticky` to work: `overflow: hidden` would turn this
    // box into the scroll container, so the toolbar would scroll away with it.
    <div className="overflow-clip rounded-xl border border-border bg-background">
      {/* Toolbar
          Sticky relative to the admin layout's scrolling pane
          (`(admin)/layout.tsx` → `overflow-y-auto`). The admin header is a
          `sticky top-0 h-16 z-30` bar in that same pane, so `top-16` keeps the
          toolbar directly below it and `z-20` keeps it under the header. */}
      <div className="sticky top-16 z-20 flex flex-wrap items-center gap-1 border-b border-border bg-card px-2 py-2 shadow-sm">
        <ToolbarButton
          label="Paragraph"
          active={editor.isActive("paragraph")}
          onClick={() => editor.chain().focus().setParagraph().run()}
        >
          <Pilcrow className="h-4 w-4" />
        </ToolbarButton>
        {([1, 2, 3] as const).map((level) => {
          const Icon = level === 1 ? Heading1 : level === 2 ? Heading2 : Heading3;
          return (
            <ToolbarButton
              key={level}
              label={`Heading ${level}`}
              active={editor.isActive("heading", { level })}
              onClick={() => editor.chain().focus().toggleHeading({ level }).run()}
            >
              <Icon className="h-4 w-4" />
            </ToolbarButton>
          );
        })}

        <ToolbarDivider />

        <ToolbarButton
          label="Bold"
          active={editor.isActive("bold")}
          onClick={run(() => editor.chain().focus().toggleBold().run())}
        >
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Italic"
          active={editor.isActive("italic")}
          onClick={run(() => editor.chain().focus().toggleItalic().run())}
        >
          <Italic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Underline"
          active={editor.isActive("underline")}
          onClick={run(() => editor.chain().focus().toggleUnderline().run())}
        >
          <UnderlineIcon className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Strikethrough"
          active={editor.isActive("strike")}
          onClick={run(() => editor.chain().focus().toggleStrike().run())}
        >
          <Strikethrough className="h-4 w-4" />
        </ToolbarButton>

        <ToolbarDivider />

        <ToolbarButton
          label="Bullet list"
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Numbered list"
          active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Blockquote"
          active={editor.isActive("blockquote")}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="h-4 w-4" />
        </ToolbarButton>

        <ToolbarDivider />

        <ToolbarButton
          label="Align left"
          active={editor.isActive({ textAlign: "left" })}
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
        >
          <AlignLeft className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Align center"
          active={editor.isActive({ textAlign: "center" })}
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
        >
          <AlignCenter className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Align right"
          active={editor.isActive({ textAlign: "right" })}
          onClick={() => editor.chain().focus().setTextAlign("right").run()}
        >
          <AlignRight className="h-4 w-4" />
        </ToolbarButton>

        <ToolbarDivider />

        <ToolbarButton
          label={editor.isActive("link") ? "Remove link" : "Add link"}
          active={editor.isActive("link")}
          onClick={() => setLinkOpen((open) => !open)}
        >
          <Link2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Horizontal divider"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
        >
          <Minus className="h-4 w-4" />
        </ToolbarButton>

        <ToolbarDivider />

        <ToolbarButton
          label={isUploading ? "Uploading image…" : "Insert image"}
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
        >
          {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        </ToolbarButton>

        <ToolbarButton
          label="Clear formatting"
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
        >
          <Eraser className="h-4 w-4" />
        </ToolbarButton>

        <ToolbarDivider />

        <ToolbarButton
          label="Undo"
          disabled={!editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <Undo className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Redo"
          disabled={!editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <Redo className="h-4 w-4" />
        </ToolbarButton>
      </div>

      {linkOpen ? (
        <div className="flex items-center gap-2 border-b border-border bg-surface px-3 py-2">
          <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            type="url"
            value={linkHref}
            placeholder="https://example.com"
            onChange={(event) => setLinkHref(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                setLink();
              }
            }}
            className="h-9 flex-1 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-[#eadfc8] focus:ring-2 focus:ring-[#eadfc8]/25"
          />
          <button
            type="button"
            onClick={setLink}
            className="cursor-pointer rounded-md bg-[#0b0b0c] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#0b0b0c]/85"
          >
            Apply
          </button>
        </div>
      ) : null}

      {uploadError ? (
        <div className="border-b border-[#eadfc8] bg-[#f7f7f5] px-3 py-2 text-sm text-[#b76e00]">
          {uploadError}
        </div>
      ) : null}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void onUploadImage(file);
          event.target.value = "";
        }}
      />

      <EditorContent editor={editor} className="blog-editor cursor-text" />
    </div>
  );
}

function ToolbarButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        disabled={disabled}
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClick}
        className={cn(
          "flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors sm:h-8 sm:w-8",
          active
            ? "bg-[#fff3df] text-[#0b0b0c]"
            : "hover:bg-[#0b0b0c]/[0.05] hover:text-[#0b0b0c]",
          disabled && "cursor-not-allowed opacity-40 hover:bg-transparent hover:text-muted-foreground",
        )}
      >
        {children}
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 top-full z-30 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#0b0b0c] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}

function ToolbarDivider() {
  return <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden="true" />;
}
