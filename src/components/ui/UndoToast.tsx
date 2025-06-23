
'use client';

import { useEffect, useState } from 'react';
import { useUndo } from '@/hooks/use-undo';
import { Button } from './button';
import { Card, CardContent } from './card';
import { Clock, RefreshCcw, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function UndoToast() {
  const { lastAction, clearTopUndoAction, triggerUndo, undoStack } = useUndo();
  const [isPending, setIsPending] = useState(false);
  
  // Auto-dismiss the toast for the current action after a delay.
  // Using lastAction.id as a key ensures the timer resets for each new action.
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (lastAction) {
      timer = setTimeout(() => {
        clearTopUndoAction();
      }, 8000); // 8 seconds
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [lastAction, clearTopUndoAction]);
  
  // Keyboard shortcut for undo
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'z') {
        if (undoStack.length > 0 && !isPending) {
            event.preventDefault();
            handleUndo();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerUndo, undoStack, isPending, lastAction]);

  const handleUndo = async () => {
    if (isPending || !lastAction) return;
    setIsPending(true);
    await triggerUndo();
    // The component will re-render with the next action in the stack.
    // We reset the pending state to false to allow the next undo.
    setIsPending(false);
  };
  
  const handleDismiss = () => {
      if (!isPending) {
        clearTopUndoAction();
      }
  }

  if (!lastAction) {
    return null;
  }

  return (
    // Add key to ensure component re-mounts when the action changes, resetting its state and timers.
    <div key={lastAction.id} className="fixed bottom-4 right-4 z-[101]">
        <Card className="w-80 shadow-2xl animate-in fade-in-0 slide-in-from-bottom-5">
            <CardContent className="p-4">
                <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <h3 className="font-semibold text-sm">Action Performed</h3>
                    </div>
                    <Button variant="ghost" size="icon" className="h-8 w-8 -mr-2 -mt-2" onClick={handleDismiss} disabled={isPending}>
                        <X className="h-6 w-6"/>
                    </Button>
                </div>
                <p className="text-sm text-muted-foreground mb-1 line-clamp-2">{lastAction.description}</p>
                <p className="text-xs text-muted-foreground/80 mb-3">{lastAction.timestamp.toLocaleTimeString()}</p>
                <Button className="w-full" onClick={handleUndo} disabled={isPending}>
                    <RefreshCcw className={cn("mr-2 h-4 w-4", isPending && "animate-spin")}/>
                    Undo ({undoStack.length})
                </Button>
                 <div className="text-center mt-2">
                    <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
                        <span className="text-xs">⌘</span>Z
                    </kbd>
                </div>
            </CardContent>
        </Card>
    </div>
  );
}
