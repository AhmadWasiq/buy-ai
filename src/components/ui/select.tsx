import React, { SelectHTMLAttributes, ReactNode, useState } from 'react';
import { cn } from '../../lib/utils';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  children: ReactNode;
}

export const Select: React.FC<{ children: ReactNode; value?: string; onValueChange?: (value: string) => void }> = ({ 
  children, 
  value, 
  onValueChange 
}) => {
  return (
    <div className="relative">
      {React.Children.map(children, (child) => {
        if (React.isValidElement(child) && child.type === SelectTrigger) {
          return React.cloneElement(child, { value, onValueChange });
        }
        if (React.isValidElement(child) && child.type === SelectContent) {
          return React.cloneElement(child, { value, onValueChange });
        }
        return child;
      })}
    </div>
  );
};

interface SelectTriggerProps extends React.HTMLAttributes<HTMLButtonElement> {
  value?: string;
  onValueChange?: (value: string) => void;
  children?: ReactNode;
}

export const SelectTrigger: React.FC<SelectTriggerProps> = ({ 
  className, 
  children,
  value,
  onValueChange,
  ...props 
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <button
      type="button"
      className={cn(
        'flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      onClick={() => setIsOpen(!isOpen)}
      {...props}
    >
      {children}
    </button>
  );
};

interface SelectValueProps {
  placeholder?: string;
}

export const SelectValue: React.FC<SelectValueProps> = ({ placeholder }) => {
  return <span>{placeholder || 'Select...'}</span>;
};

interface SelectContentProps {
  children: ReactNode;
  value?: string;
  onValueChange?: (value: string) => void;
}

export const SelectContent: React.FC<SelectContentProps> = ({ 
  children, 
  value, 
  onValueChange 
}) => {
  return (
    <div className="absolute top-full left-0 right-0 z-50 mt-1 max-h-60 overflow-auto rounded-md border bg-background shadow-lg">
      {React.Children.map(children, (child) => {
        if (React.isValidElement(child) && child.type === SelectItem) {
          return React.cloneElement(child, { 
            currentValue: value, 
            onSelect: onValueChange 
          });
        }
        return child;
      })}
    </div>
  );
};

interface SelectItemProps {
  value: string;
  children: ReactNode;
  currentValue?: string;
  onSelect?: (value: string) => void;
}

export const SelectItem: React.FC<SelectItemProps> = ({ 
  value, 
  children, 
  currentValue, 
  onSelect 
}) => {
  const isSelected = currentValue === value;

  return (
    <div
      className={cn(
        'relative flex cursor-pointer select-none items-center rounded-sm py-1.5 px-2 text-sm outline-none hover:bg-accent hover:text-accent-foreground',
        isSelected && 'bg-accent text-accent-foreground'
      )}
      onClick={() => onSelect?.(value)}
    >
      {children}
    </div>
  );
};
