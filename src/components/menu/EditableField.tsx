'use client';

import { useState, useTransition, useRef, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Loader2, Check, X } from 'lucide-react';

interface EditableFieldProps {
  initialValue: string | number;
  onSave: (value: string | number) => Promise<any>;
  label: string;
  className?: string;
  textClassName?: string;
  as?: 'input' | 'textarea';
  inputType?: 'text' | 'number';
}

export function EditableField({
  initialValue,
  onSave,
  label,
  className,
  textClassName,
  as = 'input',
  inputType = 'text',
}: EditableFieldProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(initialValue);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);
  
  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  const handleSave = () => {
    if (value === initialValue) {
      setIsEditing(false);
      return;
    }
    startTransition(async () => {
      await onSave(value);
      setIsEditing(false);
    });
  };
  
  const handleCancel = () => {
    setValue(initialValue);
    setIsEditing(false);
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && as !== 'textarea') {
      handleSave();
    } else if (e.key === 'Escape') {
      handleCancel();
    }
  };

  if (isEditing) {
    const InputComponent = as === 'textarea' ? Textarea : Input;
    return (
      <div className={cn('relative', className)}>
        <InputComponent
          // @ts-ignore
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          type={inputType}
          aria-label={`Edit ${label}`}
          className={cn(inputType === 'number' ? 'pr-16' : 'pr-16', textClassName)}
          step={inputType === 'number' ? '0.01' : undefined}
          disabled={isPending}
        />
        <div className="absolute top-1/2 right-2 -translate-y-1/2 flex items-center gap-1">
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
             <>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleSave}><Check className="h-4 w-4"/></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleCancel}><X className="h-4 w-4"/></Button>
             </>
            )}
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => setIsEditing(true)}
      className={cn('hover:bg-muted/50 p-2 -m-2 rounded-md cursor-pointer transition-colors', className)}
      role="button"
      tabIndex={0}
      onFocus={() => setIsEditing(true)}
    >
      <span className={textClassName}>{value}</span>
    </div>
  );
}
