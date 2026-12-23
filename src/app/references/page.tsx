"use client";

import { useEffect, useMemo, useState } from "react";
import { Library, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ReferenceDetailView } from "@/components/references/ReferenceDetailView";
import { ReferenceForm } from "@/components/references/ReferenceForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useHydrated } from "@/hooks/useHydrated";
import { useReferences } from "@/hooks/useReferences";
import { getLanguage, LANGUAGES, REFERENCE_CATEGORIES } from "@/lib/constants";
import { excerpt } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settings-store";
import type {
  LanguageCode,
  Reference,
  ReferenceCategory,
  ReferenceInput,
} from "@/types";

export default function ReferencesPage() {
  const hydrated = useHydrated();
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const {
    builtInRefs,
    userRefs,
    loading,
    addReference,
    editReference,
    removeReference,
  } = useReferences();

  const [filterLang, setFilterLang] = useState<"all" | LanguageCode>("all");
  const [category, setCategory] = useState<"all" | ReferenceCategory>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Reference | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Reference | null>(null);

  useEffect(() => {
    if (hydrated) setFilterLang(activeLanguage);
  }, [hydrated, activeLanguage]);

  const allRefs = useMemo(
    () => [...userRefs, ...builtInRefs],
    [userRefs, builtInRefs]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRefs
      .filter((ref) => {
        if (
          filterLang !== "all" &&
          ref.language !== filterLang &&
          ref.language !== "all"
        ) {
          return false;
        }
        if (category !== "all" && ref.category !== category) return false;
        if (!q) return true;
        return (
          ref.title.toLowerCase().includes(q) ||
          ref.content.toLowerCase().includes(q) ||
          ref.tags.some((tag) => tag.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.isBuiltIn !== b.isBuiltIn) return a.isBuiltIn ? 1 : -1;
        return a.title.localeCompare(b.title);
      });
  }, [allRefs, filterLang, category, query]);

  async function handleSubmit(input: ReferenceInput) {
    if (editing) {
      const updated = await editReference(editing.id, input);
      if (updated) setSelected(updated);
      toast.success("Reference updated");
    } else {
      const created = await addReference(input);
      setSelected(created);
      toast.success("Reference added");
    }
  }

  async function handleDelete(reference: Reference) {
    await removeReference(reference.id);
    setSelected(null);
    toast.success("Reference deleted");
  }

  if (selected) {
    return (
      <>
        <ReferenceDetailView
          reference={selected}
          onBack={() => setSelected(null)}
          onEdit={(target) => {
            setEditing(target);
            setDialogOpen(true);
          }}
          onDelete={handleDelete}
        />
        <ReferenceForm
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          reference={editing}
          defaultLanguage={activeLanguage}
          onSubmit={handleSubmit}
        />
      </>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
      <PageHeader
        icon={Library}
        title="References"
        description="Grammar guides, pronunciation notes and your own cheat sheets."
        action={
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New reference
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
            placeholder="Search references…"
            className="pl-8"
            aria-label="Search references"
          />
        </div>
        <Select
          value={filterLang}
          onValueChange={(value) =>
            setFilterLang(value as "all" | LanguageCode)
          }
        >
          <SelectTrigger className="w-[170px]" aria-label="Filter by language">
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
        <Select
          value={category}
          onValueChange={(value) =>
            setCategory(value as "all" | ReferenceCategory)
          }
        >
          <SelectTrigger className="w-[160px]" aria-label="Filter by category">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {REFERENCE_CATEGORIES.map((cat) => (
              <SelectItem key={cat.id} value={cat.id}>
                {cat.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-36 w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">No references found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try another filter, or add your own notes.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((reference) => {
            const language =
              reference.language === "all"
                ? null
                : getLanguage(reference.language);
            return (
              <button
                key={reference.id}
                type="button"
                className="text-left"
                onClick={() => setSelected(reference)}
              >
                <Card className="h-full transition-colors hover:border-primary/50">
                  <CardHeader>
                    <CardTitle className="text-base">
                      {reference.title}
                    </CardTitle>
                    <CardDescription>
                      {excerpt(reference.content, 100)}
                    </CardDescription>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge variant="secondary" className="text-xs">
                        {language ? (
                          <>
                            <span aria-hidden className="mr-1">
                              {language.flag}
                            </span>
                            {language.name}
                          </>
                        ) : (
                          "General"
                        )}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {REFERENCE_CATEGORIES.find(
                          (cat) => cat.id === reference.category
                        )?.label ?? "Other"}
                      </Badge>
                      {!reference.isBuiltIn && (
                        <Badge variant="outline" className="text-xs">
                          My notes
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                </Card>
              </button>
            );
          })}
        </div>
      )}

      <ReferenceForm
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        reference={editing}
        defaultLanguage={activeLanguage}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
