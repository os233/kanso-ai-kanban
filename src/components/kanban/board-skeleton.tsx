/** 动态加载看板时的占位骨架（避免拖拽库参与 SSR）。 */
export function BoardSkeleton() {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-line px-4 pb-4 pt-5 lg:px-7 lg:pt-6">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-raised" />
          <div className="h-5 w-16 animate-pulse rounded-md bg-raised" />
        </div>
        <div className="mt-2 h-4 w-64 max-w-full animate-pulse rounded bg-raised/70" />
        <div className="mt-5 flex flex-wrap gap-2">
          <div className="h-9 w-40 animate-pulse rounded-lg bg-raised" />
          <div className="h-9 w-44 animate-pulse rounded-lg bg-raised" />
          <div className="h-9 w-28 animate-pulse rounded-lg bg-raised" />
        </div>
      </div>
      <div className="grid flex-1 grid-cols-3 gap-4 p-4 lg:p-7">
        {[0, 1, 2].map((column) => (
          <div key={column} className="min-h-[420px] rounded-2xl border border-line/70 bg-inset/50 p-3">
            <div className="mb-3 flex items-center gap-2">
              <div className="h-2 w-2 animate-pulse rounded-full bg-line-strong" />
              <div className="h-3.5 w-16 animate-pulse rounded bg-raised" />
            </div>
            <div className="space-y-2.5">
              {Array.from({ length: column === 0 ? 2 : column === 1 ? 2 : 1 }).map((_, card) => (
                <div key={card} className="h-28 animate-pulse rounded-xl border border-line bg-surface/80" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
