import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'ghost' | 'outline' | 'primary' | 'success' | 'info' | 'warning' | 'system';
  size?: 'default' | 'icon' | 'sm';
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', ...props }, ref) => {
    const baseClasses = "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gray-400 disabled:pointer-events-none disabled:opacity-50";
    
    const variantClasses = {
      default: 'bg-gray-900 text-white shadow hover:bg-gray-900/90 dark:bg-gray-50 dark:text-gray-900 dark:hover:bg-gray-50/90',
      destructive: 'bg-[#E53935] text-white shadow-sm hover:bg-[#E53935]/90',
      ghost: 'hover:bg-gray-200 hover:text-gray-900 dark:hover:bg-gray-700 dark:hover:text-gray-50',
      outline: 'border border-gray-300 bg-transparent shadow-sm hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800',
      primary: 'bg-[#1565C0] text-white shadow hover:bg-[#1565C0]/90',
      success: 'bg-[#43A047] text-white shadow hover:bg-[#43A047]/90',
      info: 'bg-[#42A5F5] text-white shadow hover:bg-[#42A5F5]/90',
      warning: 'bg-[#FBC02D] text-black shadow hover:bg-[#FBC02D]/90',
      system: 'bg-[#8E24AA] text-white shadow hover:bg-[#8E24AA]/90'
    };
    
    const sizeClasses = {
      default: 'h-9 px-4 py-2',
      icon: 'h-9 w-9',
      sm: 'h-8 px-3 text-xs',
    };

    return (
      <button
        className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button };