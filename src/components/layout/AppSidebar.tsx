import { Brand } from "./Brand";
import { SidebarNav } from "./SidebarNav";

/** Persistent sidebar, visible from the md breakpoint up */
export function AppSidebar() {
  return (
    <aside className="hidden w-60 shrink-0 border-r bg-sidebar text-sidebar-foreground md:flex md:flex-col">
      <div className="flex h-14 items-center border-b px-4">
        <Brand />
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        <SidebarNav />
      </div>
      <div className="border-t p-3 text-xs text-muted-foreground">
        All data stays in your browser.
      </div>
    </aside>
  );
}
