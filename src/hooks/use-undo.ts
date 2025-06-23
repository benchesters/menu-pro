
'use client';

import { createContext, useContext } from 'react';

export interface UndoAction {
  id: string;
  description: string;
  timestamp: Date;
  execute: () => Promise<void>;
}

export interface UndoContextType {
  lastAction: UndoAction | null; // The most recent action, for the toast to display
  undoStack: UndoAction[]; // The full history
  setUndoAction: (action: Omit<UndoAction, 'id' | 'timestamp'>) => void;
  clearTopUndoAction: () => void; // Removes the last action without executing it
  triggerUndo: () => Promise<void>; // Executes the last action and removes it
}

export const UndoContext = createContext<UndoContextType | null>(null);

export function useUndo() {
  const context = useContext(UndoContext);
  if (!context) {
    throw new Error('useUndo must be used within an UndoProvider');
  }
  return context;
}
