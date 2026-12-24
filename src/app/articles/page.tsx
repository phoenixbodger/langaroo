"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FileText, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { ArticleCard } from "@/components/articles/ArticleCard";
import { ArticleForm } from "@/components/articles/ArticleForm";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useArticles } from "@/hooks/useArticles";
import { useHydrated } from "@/hooks/useHydrated";
import { getLanguage, LANGUAGES } from "@/lib/constants";
import { useSettingsStore } from "@/stores/settings-store";
import type { Article, ArticleInput, LanguageCode } from "@/types";

function ArticlesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const { articles, loading, addArticle, editArticle, removeArticle } =
    useArticles();

  const [query, setQuery] = useState("");
  const [languageFilter, setLanguageFilter] = useState<"all" | LanguageCode>(
    "all"
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Article | null>(null);

  // Default the filter to the active language once settings are available
  useEffect(() => {
    if (hydrated) setLanguageFilter(activeLanguage);
  }, [hydrated, activeLanguage]);

  // /articles?new=1 opens the create dialog directly
  const openNew = searchParams.get("new") === "1";
  useEffect(() => {
    if (!openNew) return;
    setEditing(null);
    setDialogOpen(true);
    router.replace("/articles", { scroll: false });
  }, [openNew, router]);

  // /articles?edit=<id> opens the edit dialog for that article
  const editId = searchParams.get("edit");
  useEffect(() => {
    if (!editId || loading) return;
    const target = articles.find((article) => article.id === editId);
    if (!target) return;
    setEditing(target);
    setDialogOpen(true);
    router.replace("/articles", { scroll: false });
  }, [editId, loading, articles, router]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((article) => {
      if (languageFilter !== "all" && article.language !== languageFilter) {
        return false;
      }
      if (!q) return true;
      return (
        article.title.toLowerCase().includes(q) ||
        article.content.toLowerCase().includes(q) ||
        article.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [articles, languageFilter, query]);

  async function handleSubmit(input: ArticleInput) {
    if (editing) {
      await editArticle(editing.id, input);
      toast.success("Article updated");
    } else {
      await addArticle(input);
      toast.success("Article added");
    }
  }

  async function handleDelete(article: Article) {
    await removeArticle(article.id);
    toast.success("Article deleted");
  }

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
      <PageHeader
        icon={FileText}
        title="Articles"
        description="Add and manage the reading material you want to study. Articles can be opened in the Reader with phonetics and text-to-speech."
        action={
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New article
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search title, content or tags…"
            className="pl-8"
            aria-label="Search articles"
          />
        </div>
        <Select
          value={languageFilter}
          onValueChange={(value) =>
            setLanguageFilter(value as "all" | LanguageCode)
          }
        >
          <SelectTrigger className="w-[180px]" aria-label="Filter by language">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All languages</SelectItem>
            {LANGUAGES.map((lang) => (
              <SelectItem key={lang.code} value={lang.code}>
                <span aria-hidden className="mr-1">
                  {lang.flag}
                </span>
                {lang.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-56 w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          {articles.length === 0 ? (
            <>
              <p className="font-medium">No articles yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Add your first article in {getLanguage(activeLanguage).name} and
                open it in the Reader.
              </p>
              <Button
                className="mt-4"
                onClick={() => {
                  setEditing(null);
                  setDialogOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Add your first article
              </Button>
            </>
          ) : (
            <>
              <p className="font-medium">No matching articles</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Try a different search term or switch the language filter.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((article) => (
            <ArticleCard
              key={article.id}
              article={article}
              onEdit={(target) => {
                setEditing(target);
                setDialogOpen(true);
              }}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <ArticleForm
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        article={editing}
        defaultLanguage={activeLanguage}
        onSubmit={handleSubmit}
      />
    </div>
  );
}

export default function ArticlesPage() {
  return (
    <Suspense fallback={<div className="p-6" />}>
      <ArticlesContent />
    </Suspense>
  );
}
