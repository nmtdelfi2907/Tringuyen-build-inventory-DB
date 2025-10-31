
import React from 'react';

export const ScrollArea: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  return (
    <div className={`relative overflow-hidden h-full ${className}`}>
      <div className="h-full w-full rounded-[inherit] overflow-y-auto pr-2">
        {children}
      </div>
    </div>
  );
};
