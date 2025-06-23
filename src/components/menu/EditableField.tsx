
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
  isCurrency?: boolean;
}

export function EditableField({
  initialValue,
  onSave,
  label,
  className,
  textClassName,
  as = 'input',
  inputType = 'text',
  isCurrency = false,
}: EditableFieldProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(initialValue);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  const shouldFormatAsCurrency = inputType === 'number' && isCurrency;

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
      const valueToSave = inputType === 'number' ? parseFloat(String(value).replace(/[^0-9.]/g, '')) || 0 : value;
      await onSave(valueToSave);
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
        {shouldFormatAsCurrency && <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">฿</span>}
        <InputComponent
          // @ts-ignore
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          type={inputType === 'number' ? 'text' : inputType}
          inputMode={inputType === 'number' ? 'decimal' : 'text'}
          aria-label={`Edit ${label}`}
          className={cn(
            'pr-14 h-auto py-1',
            shouldFormatAsCurrency && 'pl-7',
            textClassName
          )}
          disabled={isPending}
        />
        <div className="absolute top-1/2 right-1 -translate-y-1/2 flex items-center gap-0">
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
             <>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleSave}><Check className="h-4 w-4"/></Button>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleCancel}><X className="h-4 w-4"/></Button>
             </>
            )}
        </div>
      </div>
    );
  }

  const currencyFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'THB', minimumFractionDigits: 2 });
  const displayValue = shouldFormatAsCurrency ? currencyFormatter.format(Number(initialValue)).replace('THB', '฿') : initialValue;

  return (
    <div
      onClick={() => setIsEditing(true)}
      className={cn('hover:bg-muted/50 p-1 -m-1 rounded-md cursor-pointer transition-colors w-full', className)}
      role="button"
      tabIndex={0}
      onFocus={() => setIsEditing(true)}
    >
      <span className={cn(textClassName, 'block w-full')}>{displayValue}</span>
    </div>
  );
}
