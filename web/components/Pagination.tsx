'use client';

export default function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  // Build a compact window of page numbers around the current page.
  const pages: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let p = start; p <= end; p++) pages.push(p);

  const btn =
    'min-w-9 rounded-lg border px-3 py-2 text-sm font-medium transition disabled:opacity-40';

  return (
    <nav className="flex items-center justify-center gap-1.5">
      <button
        className={`${btn} border-slate-300 text-slate-700 hover:bg-slate-100`}
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
      >
        Trước
      </button>

      {start > 1 && (
        <>
          <PageBtn p={1} active={page === 1} onChange={onChange} />
          {start > 2 && <span className="px-1 text-slate-400">…</span>}
        </>
      )}

      {pages.map((p) => (
        <PageBtn key={p} p={p} active={p === page} onChange={onChange} />
      ))}

      {end < totalPages && (
        <>
          {end < totalPages - 1 && (
            <span className="px-1 text-slate-400">…</span>
          )}
          <PageBtn
            p={totalPages}
            active={page === totalPages}
            onChange={onChange}
          />
        </>
      )}

      <button
        className={`${btn} border-slate-300 text-slate-700 hover:bg-slate-100`}
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
      >
        Sau
      </button>
    </nav>
  );
}

function PageBtn({
  p,
  active,
  onChange,
}: {
  p: number;
  active: boolean;
  onChange: (page: number) => void;
}) {
  return (
    <button
      onClick={() => onChange(p)}
      className={`min-w-9 rounded-lg border px-3 py-2 text-sm font-medium transition ${
        active
          ? 'border-brand-600 bg-brand-600 text-white'
          : 'border-slate-300 text-slate-700 hover:bg-slate-100'
      }`}
    >
      {p}
    </button>
  );
}
