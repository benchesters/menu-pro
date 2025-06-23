
'use client';

import { useState, useCallback, ReactNode } from 'react';
import { UndoContext, UndoAction, UndoContextType } from '@/hooks/use-undo';

export function UndoProvider({ children }: { children: ReactNode }) {
  const [lastAction, setLastAction] = useState<UndoAction | null>(null);

  const setUndoAction = useCallback((action: Omit<UndoAction, 'id' | 'timestamp'>) => {
    setLastAction({
      ...action,
      id: new Date().getTime().toString(),
      timestamp: new Date(),
    });
  }, []);
  
  const clearUndoAction = useCallback(() => {
    setLastAction(null);
  }, []);

  const triggerUndo = useCallback(async () => {
    if (lastAction) {
      // Execute the action first, then clear it.
      // The pending state in the toast will prevent multiple undos.
      await lastAction.execute();
      setLastAction(null);
    }
  }, [lastAction]);

  return (
    <UndoContext.Provider value={{ lastAction, setUndoAction, clearUndoAction, triggerUndo }}>
      {children}
    </UndoContext.Provider>
  );
}
