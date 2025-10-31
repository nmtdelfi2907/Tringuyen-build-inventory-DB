
import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';

interface AccordionContextType {
  value: string | undefined;
  setValue: React.Dispatch<React.SetStateAction<string | undefined>>;
  collapsible: boolean;
}

const AccordionContext = createContext<AccordionContextType | null>(null);

const useAccordion = () => {
  const context = useContext(AccordionContext);
  if (!context) {
    throw new Error('useAccordion must be used within an <Accordion>');
  }
  return context;
};

export const Accordion: React.FC<{
  children: React.ReactNode;
  type: 'single';
  collapsible?: boolean;
  defaultValue?: string;
  className?: string;
}> = ({ children, collapsible = false, defaultValue, className }) => {
  const [value, setValue] = useState<string | undefined>(defaultValue);
  return (
    <AccordionContext.Provider value={{ value, setValue, collapsible }}>
      {/* FIX: Apply the passed className to the wrapper div. */}
      <div className={`w-full ${className || ''}`.trim()}>{children}</div>
    </AccordionContext.Provider>
  );
};


interface AccordionItemContextType {
    itemValue: string;
    isOpen: boolean;
}
const AccordionItemContext = createContext<AccordionItemContextType | null>(null);

export const AccordionItem: React.FC<{
  children: React.ReactNode;
  value: string;
  className?: string;
}> = ({ children, value: itemValue, className = '' }) => {
    const { value } = useAccordion();
    const isOpen = value === itemValue;
    return (
        <AccordionItemContext.Provider value={{ itemValue, isOpen }}>
            <div className={`overflow-hidden ${className}`}>
                {children}
            </div>
        </AccordionItemContext.Provider>
    );
};

export const AccordionTrigger: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const { setValue, collapsible } = useAccordion();
  const itemContext = useContext(AccordionItemContext);
  if(!itemContext) throw new Error("AccordionTrigger must be used inside AccordionItem");

  const { itemValue, isOpen } = itemContext;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (isOpen && collapsible) {
      setValue(undefined);
    } else {
      setValue(itemValue);
    }
  };

  return (
    <button
      onClick={handleClick}
      className={`flex w-full items-center py-2 text-left font-medium transition-all hover:underline [&[data-state=open]>svg]:rotate-180 ${className}`}
      data-state={isOpen ? 'open' : 'closed'}
    >
      {children}
      <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200" />
    </button>
  );
};

export const AccordionContent: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
    const itemContext = useContext(AccordionItemContext);
    if(!itemContext) throw new Error("AccordionContent must be used inside AccordionItem");
    
    const { isOpen } = itemContext;
    const contentRef = useRef<HTMLDivElement>(null);
    const [height, setHeight] = useState('0px');

    useEffect(() => {
        if(contentRef.current) {
            setHeight(isOpen ? `${contentRef.current.scrollHeight}px` : '0px');
        }
    }, [isOpen, children]);
    
  return (
    <div
      style={{ maxHeight: height }}
      className={`overflow-hidden text-sm transition-all duration-300 ease-in-out data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down ${className}`}
      data-state={isOpen ? 'open' : 'closed'}
    >
      <div ref={contentRef} className="pb-1 pt-0">{children}</div>
    </div>
  );
};
