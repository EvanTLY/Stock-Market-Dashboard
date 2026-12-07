/** Keyboard shortcuts hook */

import { useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useStore } from '../store/useStore';

interface Shortcut {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  action: () => void;
  description: string;
  disabled?: boolean;
}

export function useKeyboardShortcuts(shortcuts: Shortcut[]) {
  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    // Don't trigger shortcuts when typing in inputs
    const target = event.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      return;
    }

    for (const shortcut of shortcuts) {
      if (shortcut.disabled) continue;

      const keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase();
      const ctrlMatch = !!shortcut.ctrlKey === (event.ctrlKey || event.metaKey);
      const shiftMatch = !!shortcut.shiftKey === event.shiftKey;
      const altMatch = !!shortcut.altKey === event.altKey;

      if (keyMatch && ctrlMatch && shiftMatch && altMatch) {
        event.preventDefault();
        shortcut.action();
        break;
      }
    }
  }, [shortcuts]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
}

// Global shortcuts available everywhere
export function useGlobalShortcuts() {
  const navigate = useNavigate();
  const location = useLocation();
  const { timeRange, setTimeRange } = useStore();

  const shortcuts = [
    {
      key: 'k',
      ctrlKey: true,
      action: () => {
        const input = document.querySelector('input[placeholder*="symbol" i]') as HTMLInputElement;
        input?.focus();
      },
      description: 'Focus search',
    },
    {
      key: '1',
      ctrlKey: true,
      action: () => setTimeRange('1D'),
      description: '1 Day view',
    },
    {
      key: '2',
      ctrlKey: true,
      action: () => setTimeRange('1W'),
      description: '1 Week view',
    },
    {
      key: '3',
      ctrlKey: true,
      action: () => setTimeRange('1M'),
      description: '1 Month view',
    },
    {
      key: '4',
      ctrlKey: true,
      action: () => setTimeRange('3M'),
      description: '3 Month view',
    },
    {
      key: '5',
      ctrlKey: true,
      action: () => setTimeRange('1Y'),
      description: '1 Year view',
    },
  ];

  useKeyboardShortcuts(shortcuts);
}

// Shortcuts for stock detail page
export function useStockDetailShortcuts(symbol?: string) {
  const navigate = useNavigate();
  const { timeRange, setTimeRange } = useStore();

  const shortcuts = [
    {
      key: 'ArrowLeft',
      action: () => navigate('/'),
      description: 'Back to dashboard',
    },
    {
      key: 'ArrowRight',
      ctrlKey: true,
      action: () => {
        // Could implement next stock in watchlist
      },
      description: 'Next stock',
    },
    {
      key: 'r',
      action: () => window.location.reload(),
      description: 'Refresh data',
    },
  ];

  useKeyboardShortcuts(shortcuts);
}

// Helper to show shortcuts help modal
export function useShortcutsHelp() {
  // This would return a modal component showing all shortcuts
  // For now, just log them
  const shortcuts = [
    { keys: 'Ctrl+K', description: 'Focus search' },
    { keys: 'Ctrl+1-5', description: 'Time range (1D/1W/1M/3M/1Y)' },
    { keys: '←', description: 'Back to dashboard (detail page)' },
    { keys: 'R', description: 'Refresh (detail page)' },
  ];

  return shortcuts;
}