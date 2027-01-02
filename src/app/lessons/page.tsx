import type { Metadata } from "next";
import Link from "next/link";
import {
  ClipboardCheck,
  GraduationCap,
  MessageSquare,
  Puzzle,
  SpellCheck,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = { title: "Lessons" };

const CATEGORIES = [
  {
    href: "/lessons/grammar",
    title: "Grammar",
    description:
      "Interactive lessons with explanations and exercises: multiple choice, fill in the blanks and sentence ordering.",
    icon: SpellCheck,
  },
  {
    href: "/lessons/chat",
    title: "AI Chat",
    description:
      "Practice conversation with an AI tutor, ask grammar questions, or role-play everyday situations.",
    icon: MessageSquare,
  },
  {
    href: "/lessons/comprehension",
    title: "Reading Comprehension",
    description:
      "Answer AI-generated questions about your articles and get instant feedback on your answers.",
    icon: ClipboardCheck,
  },
  {
    href: "/lessons/vocabulary",
    title: "Vocabulary",
    description:
      "Play word games with your vocabulary lists: listen and write words or definitions, and translate AI practice sentences.",
    icon: Puzzle,
  },
];

export default function LessonsPage() {
  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
      <PageHeader
        icon={GraduationCap}
        title="Lessons"
        description="Choose how you want to practice: structured grammar, an AI conversation partner, reading comprehension quizzes, or vocabulary games."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {CATEGORIES.map((category) => {
          const Icon = category.icon;
          return (
            <Link key={category.href} href={category.href} className="group">
              <Card className="h-full transition-colors group-hover:border-primary/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Icon className="h-4 w-4" aria-hidden /> {category.title}
                  </CardTitle>
                  <CardDescription>{category.description}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
