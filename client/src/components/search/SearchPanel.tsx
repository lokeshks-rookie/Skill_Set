'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { Search, Sparkles, LoaderCircle, CircleAlert, X } from 'lucide-react';
import type { SearchResult } from '@skillset/shared';
import { cn } from '@/lib/utils';
import { useDebounce } from '@/hooks/useDebounce';
import { useStore } from '@/store/useStore';
import * as api from '@/lib/api';

type SearchMode = 'search' | 'ai';

function HighlightedLabel({ label, query }: { label: string; query: string }) {
  const q = query.trim();
  if (!q) return <span>{label}</span>;

  const lowerLabel = label.toLowerCase();
  const lowerQ = q.toLowerCase();
  const idx = lowerLabel.indexOf(lowerQ);
  if (idx === -1) return <span>{label}</span>;

  return (
    <span>
      {label.slice(0, idx)}
      <strong className="font-bold text-text-1">
        {label.slice(idx, idx + q.length)}
      </strong>
      {label.slice(idx + q.length)}
    </span>
  );
}

export function SearchPanel() {
  const searchOpen = useStore((s) => s.searchOpen);
  const setSearchOpen = useStore((s) => s.setSearchOpen);
  const expandToNode = useStore((s) => s.expandToNode);
  const setSelectedNode = useStore((s) => s.setSelectedNode);
  const highlightNode = useStore((s) => s.highlightNode);
  const openSidePanel = useStore((s) => s.openSidePanel);
  const getNodeById = useStore((s) => s.getNodeById);

  const { setCenter } = useReactFlow();

  const [mode, setMode] = useState<SearchMode>('search');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [hasSearchedAi, setHasSearchedAi] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const debouncedQuery = useDebounce(query, 120);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when opened
  useEffect(() => {
    if (searchOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    } else {
      setResults([]);
      setInlineError(null);
      setHasSearchedAi(false);
    }
  }, [searchOpen]);

  // Close on outside click
  useEffect(() => {
    if (!searchOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as HTMLElement)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [searchOpen, setSearchOpen]);

  // Tier 1 & Tier 2 typeahead search
  useEffect(() => {
    if (!searchOpen || mode !== 'search') return;

    const trimmed = debouncedQuery.trim();
    if (!trimmed) {
      setResults([]);
      setInlineError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setInlineError(null);

    api
      .searchSuggest(trimmed)
      .then(({ results: nextResults, semanticError }) => {
        if (cancelled) return;
        setResults(nextResults);
        setActiveIndex(0);
        setInlineError(semanticError ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        setResults([]);
        setInlineError(err instanceof Error ? err.message : 'Search failed');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, mode, searchOpen]);

  const runAiSearch = useCallback(async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;

    setLoading(true);
    setInlineError(null);
    setHasSearchedAi(true);

    try {
      const nextResults = await api.searchAi(trimmed);
      setResults(nextResults);
      setActiveIndex(0);
    } catch (err) {
      setResults([]);
      setInlineError(
        err instanceof Error ? err.message : 'AI search is temporarily unavailable',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSelectResult = useCallback(
    async (result: SearchResult) => {
      const targetId = result.node._id;
      await expandToNode(targetId);
      setSelectedNode(targetId);
      openSidePanel(targetId);
      highlightNode(targetId);
      setSearchOpen(false);

      // Pan & zoom after React Flow updates uncollapsed nodes
      requestAnimationFrame(() => {
        const latest = getNodeById(targetId) ?? result.node;
        setCenter(latest.position.x + 100, latest.position.y + 110, {
          zoom: 1.05,
          duration: 450,
        });
      });
    },
    [expandToNode, setSelectedNode, openSidePanel, highlightNode, setSearchOpen, getNodeById, setCenter],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setSearchOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (mode === 'ai') {
        runAiSearch(query);
      } else if (results[activeIndex]) {
        handleSelectResult(results[activeIndex]);
      } else if (query.trim().length > 0) {
        setMode('ai');
        runAiSearch(query);
      }
    }
  };

  const showDropdown =
    searchOpen &&
    (loading ||
      inlineError !== null ||
      results.length > 0 ||
      (mode === 'search' && debouncedQuery.trim().length > 0) ||
      (mode === 'ai' && hasSearchedAi));

  return (
    <div ref={containerRef} className="relative flex items-center justify-end">
      {!searchOpen ? (
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Search skills"
          className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-pill)] border border-line bg-surface-1 text-text-2 transition-all duration-200 hover:border-line-strong hover:bg-surface-2 hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Search size={20} strokeWidth={1.5} absoluteStrokeWidth />
        </button>
      ) : (
        <div className="flex w-[360px] flex-col transition-all duration-200 ease-out max-md:w-[calc(100vw-32px)]">
          {/* Pill input row */}
          <div className="flex h-12 items-center gap-2 rounded-[var(--radius-pill)] border border-accent bg-surface-2 pr-1.5 pl-4">
            <Search
              size={18}
              strokeWidth={1.5}
              absoluteStrokeWidth
              className="shrink-0 text-text-2"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (mode === 'ai') setHasSearchedAi(false);
              }}
              onKeyDown={handleKeyDown}
              placeholder={
                mode === 'ai' ? 'Ask AI for related skills…' : 'Search skills…'
              }
              aria-label="Search skills"
              aria-expanded={showDropdown}
              className="min-w-0 flex-1 bg-transparent text-[18px] font-medium text-text-1 placeholder:text-mute focus:outline-none"
            />

            {/* Segmented mode toggle */}
            <div
              role="group"
              aria-label="Search mode"
              className="flex shrink-0 items-center rounded-[var(--radius-pill)] bg-canvas p-0.5"
            >
              <button
                type="button"
                onClick={() => {
                  setMode('search');
                  setHasSearchedAi(false);
                  inputRef.current?.focus();
                }}
                className={cn(
                  'h-8 rounded-[var(--radius-pill)] px-3 text-[14px] leading-none font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  mode === 'search'
                    ? 'bg-line text-text-1'
                    : 'text-text-2 hover:text-text-1',
                )}
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('ai');
                  inputRef.current?.focus();
                  if (query.trim()) {
                    runAiSearch(query);
                  }
                }}
                className={cn(
                  'flex h-8 items-center gap-1.5 rounded-[var(--radius-pill)] px-3 text-[14px] leading-none font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  mode === 'ai'
                    ? 'bg-line text-text-1'
                    : 'text-text-2 hover:text-text-1',
                )}
              >
                <Sparkles size={14} strokeWidth={1.5} absoluteStrokeWidth />
                AI
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Close search"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-pill)] text-text-2 transition-colors hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <X size={16} strokeWidth={1.5} absoluteStrokeWidth />
            </button>
          </div>

          {/* Dropdown */}
          {showDropdown && (
            <div
              role="listbox"
              aria-label="Search results"
              className="animate-context-menu mt-2 max-h-[480px] overflow-y-auto rounded-[16px] border border-line bg-surface-1 p-2"
            >
              {inlineError && (
                <div className="mb-1 flex items-center gap-2 rounded-[var(--radius-item)] px-3 py-2 text-[14px] leading-[18px] font-medium text-danger">
                  <CircleAlert size={16} strokeWidth={1.5} absoluteStrokeWidth />
                  <span>{inlineError}</span>
                </div>
              )}

              {loading && (
                <div className="flex items-center gap-3 px-3 py-4 text-[16px] font-medium text-text-2">
                  <LoaderCircle
                    size={20}
                    strokeWidth={1.5}
                    absoluteStrokeWidth
                    className="animate-spin"
                  />
                  <span>{mode === 'ai' ? 'Searching related skills…' : 'Searching…'}</span>
                </div>
              )}

              {!loading && results.length === 0 && !inlineError && (
                <div className="px-3 py-5">
                  <p className="text-[28px] leading-[32px] font-semibold tracking-[-0.01em] text-text-1">
                    No related skills found
                  </p>
                  <p className="mt-1 text-[16px] leading-[22px] font-medium text-mute">
                    {mode === 'search'
                      ? 'Try another keyword or press Enter for AI search.'
                      : 'No skills in your network matched that concept.'}
                  </p>
                </div>
              )}

              {!loading &&
                results.slice(0, 8).map((result, idx) => {
                  const isActive = idx === activeIndex;
                  const ancestorText = result.path.slice(0, -1).join(' / ') || 'Root';

                  return (
                    <button
                      key={result.node._id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelectResult(result)}
                      className={cn(
                        'flex min-h-[56px] w-full flex-col justify-center rounded-[var(--radius-item)] border-l px-3 py-2 text-left transition-colors duration-150 focus:outline-none',
                        isActive
                          ? 'border-l-accent bg-surface-2'
                          : 'border-l-transparent hover:bg-surface-2',
                      )}
                    >
                      <span className="truncate text-[19px] leading-[24px] font-semibold text-text-1">
                        <HighlightedLabel label={result.node.label} query={query} />
                      </span>
                      <span className="truncate text-[16px] leading-[22px] font-medium text-text-2">
                        {ancestorText}
                      </span>
                      {result.matchedVia && (
                        <span className="mt-0.5 flex items-center gap-1.5 text-[14px] leading-[18px] font-medium text-text-2">
                          <Sparkles size={14} strokeWidth={1.5} absoluteStrokeWidth />
                          matched via {result.matchedVia}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
