
'use client';

import { useState, useCallback, ReactNode } from 'react';
import { UndoContext, UndoAction } from '@/hooks/use-undo';

const MAX_UNDO_HISTORY = 10;

export function UndoProvider({ children }: { children: ReactNode }) {
  const [undoStack, setUndoStack] = useState<UndoAction[]>([]);

  const setUndoAction = useCallback((action: Omit<UndoAction, 'id' | 'timestamp'>) => {
    const newAction = {
      ...action,
      id: new Date().getTime().toString(),
      timestamp: new Date(),
    };
    
    setUndoStack(prevStack => {
      const newStack = [newAction, ...prevStack];
      return newStack.slice(0, MAX_UNDO_HISTORY);
    });
  }, []);
  
  const clearTopUndoAction = useCallback(() => {
    setUndoStack(prevStack => prevStack.slice(1));
  }, []);

  const triggerUndo = useCallback(async () => {
    const actionToUndo = undoStack[0];
    if (actionToUndo) {
      await actionToUndo.execute();
      setUndoStack(prevStack => prevStack.slice(1));
    }
  }, [undoStack]);

  const lastAction = undoStack.length > 0 ? undoStack[0] : null;

  return (
    <UndoContext.Provider value={{ lastAction, undoStack, setUndoAction, clearTopUndoAction, triggerUndo }}>
      {children}
    </UndoContext.Provider>
  );
}
