"use client";

import { useEffect, useState } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { cn } from "@/lib/utils";

/**
 * Renders markdown as sanitized HTML.
 * Sanitization runs in the browser (DOMPurify needs the DOM), so the HTML is
 * produced in an effect — server and first client render both output an empty
 * container, which keeps hydration consistent.
 */
export function Markdown({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  const [html, setHtml] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const raw = await marked.parse(content, {
        async: true,
        breaks: true,
        gfm: true,
      });
      const clean = DOMPurify.sanitize(raw);
      if (!cancelled) setHtml(clean);
    })();
    return () => {
      cancelled = true;
    };
  }, [content]);

  return (
    <div
      className={cn("markdown-body", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
