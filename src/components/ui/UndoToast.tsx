
'use client';

import { useEffect, useState } from 'react';
import { useUndo } from '@/hooks/use-undo';
import { Button } from './button';
import { Card, CardContent } from './card';
import { Clock, RefreshCcw, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function UndoToast() {
  const { lastAction, clearUndoAction, triggerUndo } = useUndo();
  const [isPending, setIsPending] = useState(false);
  
  // Auto-dismiss the toast after a delay
  useEffect(() => {
    if (lastAction && !isPending) {
      const timer = setTimeout(() => {
        clearUndoAction();
      }, 8000); // 8 seconds
      return () => clearTimeout(timer);
    }
  }, [lastAction, clearUndoAction, isPending]);
  
  // Keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'z') {
        if (lastAction && !isPending) {
            event.preventDefault();
            handleUndo();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerUndo, lastAction, isPending]);

  const handleUndo = async () => {
    if (isPending || !lastAction) return;
    setIsPending(true);
    await triggerUndo();
    // The component will unmount after the action is done, so no need to set isPending to false.
  };

  if (!lastAction) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-[101]">
        <Card className="w-80 shadow-2xl animate-in fade-in-0 slide-in-from-bottom-5">
            <CardContent className="p-4">
                <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <h3 className="font-semibold text-sm">Last Action</h3>
                    </div>
                    <Button variant="ghost" size="icon" className="h-6 w-6 -mr-2 -mt-2" onClick={clearUndoAction} disabled={isPending}>
                        <X className="h-4 w-4"/>
                    </Button>
                </div>
                <p className="text-sm text-muted-foreground mb-1 line-clamp-2">{lastAction.description}</p>
                <p className="text-xs text-muted-foreground/80 mb-3">{lastAction.timestamp.toLocaleTimeString()}</p>
                <Button className="w-full" onClick={handleUndo} disabled={isPending}>
                    <RefreshCcw className={cn("mr-2 h-4 w-4", isPending && "animate-spin")}/>
                    Undo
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
