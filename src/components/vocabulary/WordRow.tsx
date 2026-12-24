"use client";

import { Pencil, Trash2, Volume2 } from "lucide-react";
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
import { useChineseScript } from "@/hooks/useChineseScript";
import { getLanguage } from "@/lib/constants";
import { speakText } from "@/lib/tts/speak";
import type { VocabularyWord } from "@/types";

interface WordRowProps {
  word: VocabularyWord;
  onEdit: (word: VocabularyWord) => void;
  onDelete: (word: VocabularyWord) => void;
}

export function WordRow({ word, onEdit, onDelete }: WordRowProps) {
  const language = getLanguage(word.language);
  // Display only: the stored word keeps the script it was saved in
  const { convert } = useChineseScript(word.language);
  const term = convert(word.term);
  const example = word.example ? convert(word.example) : "";
  const due = word.srs.due <= Date.now();

  return (
    <li className="flex items-start gap-3 rounded-lg border p-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-medium" dir="auto">
            {term}
          </span>
          {word.phonetics && (
            <span className="text-sm text-muted-foreground">
              /{word.phonetics}/
            </span>
          )}
          {due && <Badge className="text-xs">due</Badge>}
        </div>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {word.definition}
        </p>
        {example && (
          <p className="mt-1 text-sm italic" dir="auto">
            {example}
            {word.exampleTranslation && (
              <span className="ml-1 not-italic text-muted-foreground">
                — {word.exampleTranslation}
              </span>
            )}
          </p>
        )}
        {word.tags.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {word.tags.map((tag) => (
              <Badge key={tag} variant="outline" className="text-xs">
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Listen to ${term}`}
          onClick={() => speakText(term, language.ttsLang)}
        >
          <Volume2 className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Edit ${term}`}
          onClick={() => onEdit(word)}
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive hover:text-destructive"
              aria-label={`Delete ${term}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this word?</AlertDialogTitle>
              <AlertDialogDescription>
                “{term}” will be removed from this list.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => onDelete(word)}>
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  );
}
