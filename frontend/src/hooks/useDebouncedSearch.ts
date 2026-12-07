/** Debounced search hook with autocomplete */

import { useState, useEffect, useCallback, useRef } from 'react';

interface SearchResult {
  symbol: string;
  name: string;
  exchange: string;
  type: string;
}

interface UseDebouncedSearchOptions {
  delay?: number;
  minQueryLength?: number;
}

export function useDebouncedSearch(
  query: string,
  options: UseDebouncedSearchOptions = {}
) {
  const { delay = 300, minQueryLength = 1 } = options;
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (query.length < minQueryLength) {
      setResults([]);
      setError(null);
      return;
    }

    // Cancel previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const search = async () => {
      setIsLoading(true);
      setError(null);

      try {
        // Use a free stock search API - using Alpha Vantage or Polygon
        // For now, we'll use a simple search against our existing API
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(query)}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error('Search failed');
        }

        const data = await response.json();
        
        if (!controller.signal.aborted) {
          setResults(data.bestMatches || data.results || data || []);
        }
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') {
          setError(err.message);
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    const timeoutId = setTimeout(search, delay);

    return () => {
      clearTimeout(timeoutId);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [query, delay, minQueryLength]);

  return { results, isLoading, error };
}

// Alternative: Client-side filtering from a predefined list
export function useLocalSearch(query: string, allStocks: { symbol: string; name: string }[], options: UseDebouncedSearchOptions = {}) {
  const { delay = 150, minQueryLength = 1 } = options;
  const [results, setResults] = useState<{ symbol: string; name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (query.length < minQueryLength) {
      setResults([]);
      return;
    }

    const timeoutId = setTimeout(() => {
      setIsLoading(true);
      
      const queryLower = query.toLowerCase();
      const filtered = allStocks
        .filter(stock => 
          stock.symbol.toLowerCase().startsWith(queryLower) ||
          stock.name.toLowerCase().includes(queryLower)
        )
        .slice(0, 10);

      setResults(filtered);
      setIsLoading(false);
    }, delay);

    return () => clearTimeout(timeoutId);
  }, [query, delay, minQueryLength, allStocks]);

  return { results, isLoading };
}