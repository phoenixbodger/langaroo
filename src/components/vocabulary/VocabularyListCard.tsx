"use client";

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
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getLanguage } from "@/lib/constants";
import { formatRelativeTime } from "@/lib/utils";
import type { VocabularyList } from "@/types";

interface VocabularyListCardProps {
  list: VocabularyList;
  wordCount: number;
  dueCount: number;
  onOpen: (list: VocabularyList) => void;
  onEdit: (list: VocabularyList) => void;
  onDelete: (list: VocabularyList) => void;
  onStudy: (list: VocabularyList) => void;
}

export function VocabularyListCard({
  list,
  wordCount,
  dueCount,
  onOpen,
  onEdit,
  onDelete,
  onStudy,
}: VocabularyListCardProps) {
  const language = getLanguage(list.language);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base">
            <button
              type="button"
              className="text-left hover:underline"
              onClick={() => onOpen(list)}
            >
              {list.name}
            </button>
          </CardTitle>
          <Badge variant="secondary" className="shrink-0">
            <span aria-hidden className="mr-1">
              {language.flag}
            </span>
            {language.nativeName}
          </Badge>
        </div>
        {list.description && (
          <CardDescription>{list.description}</CardDescription>
        )}
      </CardHeader>

      <CardContent className="flex-1 pb-3">
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">
            {wordCount} {wordCount === 1 ? "word" : "words"}
          </Badge>
          <Badge variant={dueCount > 0 ? "default" : "outline"}>
            {dueCount} due
          </Badge>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Updated {formatRelativeTime(list.updatedAt)}
        </p>
      </CardContent>

      <CardFooter className="gap-1.5">
        <Button size="sm" onClick={() => onOpen(list)}>
          Open
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={dueCount === 0}
          onClick={() => onStudy(list)}
        >
          Study
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onEdit(list)}
          aria-label={`Edit ${list.name}`}
        >
          Edit
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              aria-label={`Delete ${list.name}`}
            >
              Delete
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this list?</AlertDialogTitle>
              <AlertDialogDescription>
                “{list.name}” and its {wordCount}{" "}
                {wordCount === 1 ? "word" : "words"} will be removed from this
                device. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => onDelete(list)}>
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  );
}
