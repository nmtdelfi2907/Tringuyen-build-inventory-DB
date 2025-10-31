
import React, { useState, useRef, useEffect, createContext, useContext } from 'react';

const DropdownMenuContext = createContext<{
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
} | null>(null);

const useDropdownMenu = () => {
    const context = useContext(DropdownMenuContext);
    if (!context) {
        throw new Error("useDropdownMenu must be used within a DropdownMenu");
    }
    return context;
};

export const DropdownMenu: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [open, setOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <DropdownMenuContext.Provider value={{ open, setOpen }}>
            <div className="relative inline-block text-left" ref={menuRef}>{children}</div>
        </DropdownMenuContext.Provider>
    );
};

export const DropdownMenuTrigger: React.FC<{ children: React.ReactNode, asChild?: boolean }> = ({ children, asChild = false }) => {
    const { setOpen } = useDropdownMenu();
    const handleToggle = (e: React.MouseEvent) => {
        e.stopPropagation();
        setOpen(prev => !prev);
    };
    
    if (asChild) {
        const child = React.Children.only(children) as React.ReactElement<any>;
        return React.cloneElement(child, {
          onClick: (e: React.MouseEvent) => {
              handleToggle(e);
              if(child.props.onClick) child.props.onClick(e);
          },
        });
    }

    return <button onClick={handleToggle}>{children}</button>;
};

const alignClasses = {
    end: "right-0",
    start: "left-0",
    center: "left-1/2 -translate-x-1/2",
};

export const DropdownMenuContent: React.FC<{ children: React.ReactNode, className?: string, align?: 'start' | 'center' | 'end' }> = ({ children, className = '', align = 'center' }) => {
    const { open } = useDropdownMenu();

    if (!open) return null;

    return (
        <div
            className={`absolute z-50 mt-2 w-56 origin-top-right rounded-md bg-white dark:bg-gray-800 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none ${alignClasses[align]} ${className}`}
            role="menu"
            aria-orientation="vertical"
        >
            <div className="py-1" role="none">
                {children}
            </div>
        </div>
    );
};

export const DropdownMenuItem: React.FC<{ children: React.ReactNode, className?: string, onSelect?: (event: React.MouseEvent<HTMLAnchorElement, MouseEvent>) => void }> = ({ children, className = '', onSelect }) => (
    <a
        href="#"
        onClick={(e) => {
            e.preventDefault();
            if(onSelect) onSelect(e);
        }}
        className={`text-gray-700 dark:text-gray-200 block px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${className}`}
        role="menuitem"
    >
        {children}
    </a>
);

export const DropdownMenuLabel: React.FC<{ children: React.ReactNode, className?: string }> = ({ children, className = '' }) => (
    <div className={`px-4 py-2 text-sm font-semibold text-gray-900 dark:text-white ${className}`} role="none">
        {children}
    </div>
);

export const DropdownMenuSeparator: React.FC<{ className?: string }> = ({ className = '' }) => (
    <div className={`my-1 h-px bg-gray-200 dark:bg-gray-600 ${className}`} role="separator" />
);