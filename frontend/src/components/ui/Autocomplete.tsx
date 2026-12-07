/** Autocomplete search component */

import { useState, useRef, useEffect, useCallback } from 'react';
import { Search, X, ChevronDown, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDebouncedSearch, useLocalSearch } from '../../hooks/useDebouncedSearch';

interface AutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelect: (item: SearchResult) => void;
  placeholder?: string;
  className?: string;
  allStocks?: SearchResult[];
  disabled?: boolean;
}



interface SearchResult {
  symbol: string;
  name: string;
  exchange?: string;
  type?: string;
}

export function Autocomplete({
  value,
  onChange,
  onSelect,
  placeholder = 'Search symbols...',
  className,
  allStocks = [],
  disabled = false,
}: AutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(value);

  // Use local search if allStocks provided, otherwise use API search
  const { results: searchResults, isLoading } = allStocks.length > 0
    ? useLocalSearch(value, allStocks, { delay: 100, minQueryLength: 1 })
    : useDebouncedSearch(value, { delay: 300, minQueryLength: 1 });

  const results = searchResults as SearchResult[];

  // Sync with controlled value
  useEffect(() => {
    setQuery(value);
  }, [value]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!isOpen) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex(prev => Math.min(prev + 1, results.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev => Math.max(prev - 1, 0));
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && results[highlightedIndex]) {
          onSelect(results[highlightedIndex]);
          setIsOpen(false);
          setHighlightedIndex(-1);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setHighlightedIndex(-1);
        inputRef.current?.blur();
        break;
    }
  }, [isOpen, results, highlightedIndex]);

  // Update highlighted index when results change
  useEffect(() => {
    setHighlightedIndex(-1);
  }, [results]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (inputRef.current && !inputRef.current.contains(e.target as Node) &&
          dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value.toUpperCase();
    setQuery(newValue);
    onChange(newValue);
    setIsOpen(true);
    setHighlightedIndex(-1);
  };

  const handleInputFocus = () => {
    if (!disabled && query.length > 0) {
      setIsOpen(true);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setQuery('');
    onChange('');
    setIsOpen(false);
    inputRef.current?.focus();
  };

  const handleResultClick = (item: SearchResult) => {
    onSelect(item);
    setQuery(item.symbol);
    onChange(item.symbol);
    setIsOpen(false);
    setHighlightedIndex(-1);
    inputRef.current?.focus();
  };

  if (disabled) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-green-500/50 focus:border-transparent"
        disabled
      />
    );
  }

  return (
    <div className="relative w-full">
      <div className="relative">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full pl-10 pr-12 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-green-500/50 focus:border-transparent"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls="autocomplete-results"
        />
        
        {(isLoading || query.length > 0) && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-300 rounded transition-colors"
            aria-label="Clear search"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}

        {isLoading && (
          <svg className="absolute right-8 top-1/2 -translate-y-1/2 w-5 h-5 text-green-400 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        )}
      </div>

      {isOpen && results.length > 0 && (
        <div
          ref={dropdownRef}
          id="autocomplete-results"
          className="absolute top-full left-0 right-0 mt-1 bg-slate-900 border border-slate-700 rounded-lg shadow-xl overflow-hidden z-50 max-h-60 overflow-y-auto"
          role="listbox"
        >
          {results.map((result, index) => (
            <button
              key={`${result.symbol}-${index}`}
              type="button"
              onClick={() => handleResultClick(result)}
              onMouseEnter={() => setHighlightedIndex(index)}
              className={result.symbol === results[highlightedIndex]?.symbol
                ? 'w-full px-4 py-3 text-left flex items-center gap-3 bg-slate-800/50'
                : 'w-full px-4 py-3 text-left flex items-center gap-3 hover:bg-slate-800/50 transition-colors'}
              role="option"
              aria-selected={highlightedIndex === index}
            >
              <div className="flex-1 min-w-0">
                <span className="font-mono font-semibold text-slate-100 truncate block">
                  {result.symbol}
                </span>
                <span className="text-xs text-slate-500 truncate block">
                  {result.name}
                </span>
              </div>
              {result.exchange && (
                <span className="text-xs text-slate-500 px-2 py-0.5 bg-slate-800 rounded">
                  {result.exchange}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}