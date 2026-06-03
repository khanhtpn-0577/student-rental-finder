'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getSuggestions } from '@/lib/listings';
import { useDebounce } from '@/lib/hooks';

export default function SearchBar({
  initialValue = '',
  onSearch,
  onDebouncedChange,
  placeholder = 'Tìm theo tiêu đề hoặc địa chỉ...',
  showSuggestions = true,
}: {
  initialValue?: string;
  onSearch: (value: string) => void;
  /** Fired 300ms after the user stops typing (live search). */
  onDebouncedChange?: (value: string) => void;
  placeholder?: string;
  showSuggestions?: boolean;
}) {
  const [value, setValue] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const debounced = useDebounce(value, 300);
  const containerRef = useRef<HTMLDivElement>(null);

  // Keep input in sync if the parent resets the term.
  useEffect(() => setValue(initialValue), [initialValue]);

  // Live search: emit the debounced term when it differs from what the parent
  // currently has applied (initialValue), so typing updates results after 300ms.
  useEffect(() => {
    if (!onDebouncedChange) return;
    if (debounced.trim() === initialValue.trim()) return;
    onDebouncedChange(debounced.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const { data: suggestions = [] } = useQuery({
    queryKey: ['suggestions', debounced],
    queryFn: () => getSuggestions(debounced),
    enabled: showSuggestions && debounced.trim().length >= 2,
  });

  // Close the suggestion dropdown when clicking outside.
  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const submit = (v: string) => {
    setOpen(false);
    onSearch(v.trim());
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(value);
        }}
        className="flex w-full overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200"
      >
        <input
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="w-full px-4 py-3 text-slate-900 outline-none"
        />
        <button
          type="submit"
          className="bg-brand-600 px-6 py-3 font-medium text-white transition hover:bg-brand-700"
        >
          Tìm
        </button>
      </form>

      {showSuggestions && open && suggestions.length > 0 && (
        <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg bg-white py-1 shadow-lg ring-1 ring-slate-200">
          {suggestions.map((s) => (
            <li key={s}>
              <button
                type="button"
                onClick={() => {
                  setValue(s);
                  submit(s);
                }}
                className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-100"
              >
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
