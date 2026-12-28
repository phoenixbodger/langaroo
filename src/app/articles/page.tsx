"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FileText, Plus, Search, Upload } from "lucide-react";
import { toast } from "sonner";
import { ArticleCard } from "@/components/articles/ArticleCard";
import { ArticleForm } from "@/components/articles/ArticleForm";
import {
  ArticleImportDialog,
  type ArticleImportValues,
} from "@/components/articles/ArticleImportDialog";
import { PageHeader } from "@/components/layout/PageHeader";
import { GenerateVocabularyDialog } from "@/components/vocabulary/GenerateVocabularyDialog";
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
  const [draft, setDraft] = useState<Partial<ArticleInput> | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [vocabArticle, setVocabArticle] = useState<Article | null>(null);

  function openCreate(nextDraft: Partial<ArticleInput> | null = null) {
    setEditing(null);
    setDraft(nextDraft);
    setDialogOpen(true);
  }

  function openEdit(target: Article) {
    setDraft(null);
    setEditing(target);
    setDialogOpen(true);
  }

  // Default the filter to the active language once settings are available
  useEffect(() => {
    if (hydrated) setLanguageFilter(activeLanguage);
  }, [hydrated, activeLanguage]);

  // /articles?new=1 opens the create dialog directly
  const openNew = searchParams.get("new") === "1";
  useEffect(() => {
    if (!openNew) return;
    openCreate();
    router.replace("/articles", { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNew, router]);

  // /articles?edit=<id> opens the edit dialog for that article
  const editId = searchParams.get("edit");
  useEffect(() => {
    if (!editId || loading) return;
    const target = articles.find((article) => article.id === editId);
    if (!target) return;
    openEdit(target);
    router.replace("/articles", { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  async function handleImport(items: ArticleImportValues[]) {
    const added: Article[] = [];
    for (const item of items) {
      added.push(
        await addArticle({
          title: item.title,
          language: item.language,
          content: item.content,
          tags: [],
        })
      );
    }
    // Make sure imported articles are visible when the filter would hide them
    if (
      languageFilter !== "all" &&
      added.some((article) => article.language !== languageFilter)
    ) {
      setLanguageFilter("all");
    }
  }

  function handleImportEdit(values: ArticleImportValues) {
    setImportOpen(false);
    openCreate(values);
  }

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
      <PageHeader
        icon={FileText}
        title="Articles"
        description="Add and manage the reading material you want to study. Articles can be opened in the Reader with phonetics and text-to-speech."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" /> Import
            </Button>
            <Button onClick={() => openCreate()}>
              <Plus className="h-4 w-4" /> New article
            </Button>
          </div>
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
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button onClick={() => openCreate()}>
                  <Plus className="h-4 w-4" /> Add your first article
                </Button>
                <Button variant="outline" onClick={() => setImportOpen(true)}>
                  <Upload className="h-4 w-4" /> Import a file
                </Button>
              </div>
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
              onEdit={openEdit}
              onDelete={handleDelete}
              onGenerateVocabulary={setVocabArticle}
              onReviewGrammar={(article) =>
                router.push(`/lessons/grammar?article=${article.id}`)
              }
            />
          ))}
        </div>
      )}

      <ArticleForm
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        article={editing}
        draft={draft}
        defaultLanguage={activeLanguage}
        onSubmit={handleSubmit}
      />

      <ArticleImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        defaultLanguage={activeLanguage}
        onImport={handleImport}
        onEditInForm={handleImportEdit}
      />

      <GenerateVocabularyDialog
        open={vocabArticle !== null}
        onOpenChange={(open) => {
          if (!open) setVocabArticle(null);
        }}
        article={vocabArticle}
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
