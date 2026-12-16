import { Skeleton } from "./ui/skeleton";

export function DashboardLayoutSkeleton() {
  return (
    <div className="flex min-h-screen bg-background" role="status" aria-live="polite" aria-busy="true" aria-label="Carregando aplicação">
      <aside className="hidden w-[280px] shrink-0 border-r border-border bg-sidebar p-4 md:block">
        <div className="flex items-center gap-3 px-2">
          <Skeleton className="size-9 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-2 w-16" />
          </div>
        </div>
        <nav className="mt-8 space-y-2 px-2" aria-label="Carregando navegação">
          {Array.from({ length: 7 }).map((_, index) => <Skeleton key={index} className="h-10 w-full rounded-lg" />)}
        </nav>
        <div className="mt-[calc(100vh-27rem)] flex items-center gap-3 px-1">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex-1 space-y-2"><Skeleton className="h-3 w-20" /><Skeleton className="h-2 w-32" /></div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="flex min-h-14 items-center gap-3 border-b border-border bg-background px-4 md:hidden">
          <Skeleton className="size-9 rounded-lg" />
          <Skeleton className="h-4 w-32" />
        </div>
        <main className="space-y-6 p-4 sm:p-6 lg:p-8">
          <div className="space-y-3"><Skeleton className="h-3 w-28" /><Skeleton className="h-9 w-64" /><Skeleton className="h-4 w-full max-w-xl" /></div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-28 rounded-xl" />)}</div>
          <Skeleton className="h-72 w-full rounded-xl" />
        </main>
      </div>
      <span className="sr-only">Aguarde enquanto o conteúdo é carregado.</span>
    </div>
  );
}
