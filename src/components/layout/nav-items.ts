import {
  BookOpen,
  Bookmark,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Home,
  Library,
  MessageSquare,
  Puzzle,
  Settings,
  SpellCheck,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  children?: NavItem[];
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/articles", label: "Articles", icon: FileText },
  { href: "/reader", label: "Reader", icon: BookOpen },
  { href: "/vocabulary", label: "Vocabulary", icon: Bookmark },
  { href: "/references", label: "References", icon: Library },
  {
    href: "/lessons",
    label: "Lessons",
    icon: GraduationCap,
    children: [
      { href: "/lessons/grammar", label: "Grammar", icon: SpellCheck },
      { href: "/lessons/chat", label: "AI Chat", icon: MessageSquare },
      {
        href: "/lessons/comprehension",
        label: "Comprehension",
        icon: ClipboardCheck,
      },
      {
        href: "/lessons/vocabulary",
        label: "Vocabulary",
        icon: Puzzle,
      },
    ],
  },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** True when the given pathname belongs to a nav item (incl. sub-routes) */
export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
