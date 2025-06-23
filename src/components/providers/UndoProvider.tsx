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
      // Hold a reference to the action to execute
      const actionToExecute = lastAction.execute;
      // Clear the action from state immediately to prevent multiple undos
      setLastAction(null);
      await actionToExecute();
    }
  }, [lastAction]);

  return (
    <UndoContext.Provider value={{ lastAction, setUndoAction, clearUndoAction, triggerUndo }}>
      {children}
    </UndoContext.Provider>
  );
}
