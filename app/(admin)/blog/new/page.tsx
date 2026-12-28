"use client";

import { AdminPage } from "@/components/admin-ui";
import { BlogEditor } from "@/components/blog-editor";

export default function NewBlogPage() {
  return (
    <AdminPage>
      <BlogEditor mode="create" />
    </AdminPage>
  );
}
