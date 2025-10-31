
import React from 'react';
import { Check } from 'lucide-react';

const Checkbox = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { checked: boolean | 'indeterminate' }
>(({ className, checked, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    role="checkbox"
    aria-checked={checked === 'indeterminate' ? 'mixed' : checked}
    data-state={checked ? 'checked' : 'unchecked'}
    className={`peer h-4 w-4 shrink-0 rounded-sm border border-gray-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gray-500 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-gray-900 data-[state=checked]:text-gray-50 dark:border-gray-600 dark:focus-visible:ring-gray-400 dark:data-[state=checked]:bg-gray-50 dark:data-[state=checked]:text-gray-900 ${className}`}
    {...props}
  >
    {checked === true && <Check className="h-4 w-4" />}
  </button>
));
Checkbox.displayName = 'Checkbox';

export { Checkbox };