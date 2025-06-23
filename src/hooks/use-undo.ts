'use client';

import { createContext, useContext } from 'react';

export interface UndoAction {
  id: string;
  description: string;
  timestamp: Date;
  execute: () => Promise<void>;
}

export interface UndoContextType {
  lastAction: UndoAction | null;
  setUndoAction: (action: Omit<UndoAction, 'id' | 'timestamp'>) => void;
  clearUndoAction: () => void;
  triggerUndo: () => Promise<void>;
}

export const UndoContext = createContext<UndoContextType | null>(null);

export function useUndo() {
  const context = useContext(UndoContext);
  if (!context) {
    throw new Error('useUndo must be used within an UndoProvider');
  }
  return context;
}
