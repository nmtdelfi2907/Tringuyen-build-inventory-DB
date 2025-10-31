import React from 'react';
import { Button } from './button';
import { Clipboard } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';

interface CodeBlockProps {
  title: string;
  code: string;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({ title, code }) => {
  const [copied, setCopied] = React.useState(false);
  const { showToast } = useToast();

  const handleCopy = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      showToast('Code copied to clipboard!', 'success');
      setTimeout(() => setCopied(false), 2000);
    }).catch(err => {
        showToast('Failed to copy code.', 'error');
        console.error('Failed to copy code: ', err);
    });
  };

  return (
    <div className="my-4">
      <div className="flex items-center justify-between mb-2 px-1">
        <h4 className="font-mono text-sm font-semibold text-gray-700 dark:text-gray-300">{title}</h4>
        <Button variant="ghost" size="sm" onClick={handleCopy}>
          <Clipboard className="h-4 w-4 mr-2" />
          {copied ? 'Copied!' : 'Copy'}
        </Button>
      </div>
      <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-xs font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
};
