"use client";

import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/markdown/Markdown";
import { getLanguage, REFERENCE_CATEGORIES } from "@/lib/constants";
import type { Reference } from "@/types";

interface ReferenceDetailViewProps {
  reference: Reference;
  onBack: () => void;
  onEdit: (reference: Reference) => void;
  onDelete: (reference: Reference) => void;
}

export function ReferenceDetailView({
  reference,
  onBack,
  onEdit,
  onDelete,
}: ReferenceDetailViewProps) {
  const categoryLabel =
    REFERENCE_CATEGORIES.find((cat) => cat.id === reference.category)?.label ??
    "Other";
  const language =
    reference.language === "all" ? null : getLanguage(reference.language);

  return (
    <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
      <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" /> All references
      </Button>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {reference.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              {language ? (
                <>
                  <span aria-hidden className="mr-1">
                    {language.flag}
                  </span>
                  {language.nativeName}
                </>
              ) : (
                "General"
              )}
            </Badge>
            <Badge variant="outline">{categoryLabel}</Badge>
            {reference.isBuiltIn && (
              <Badge variant="outline">Built-in</Badge>
            )}
          </div>
        </div>
        {!reference.isBuiltIn && (
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onEdit(reference)}
            >
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this reference?</AlertDialogTitle>
                  <AlertDialogDescription>
                    “{reference.title}” will be removed from this device.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => onDelete(reference)}>
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>

      <article className="rounded-xl border p-4 sm:p-6">
        <Markdown content={reference.content} />
      </article>
    </div>
  );
}
