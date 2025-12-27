import { useState, useRef, useEffect } from 'react';
import { ChevronDownIcon, ArrowsUpDownIcon } from '@heroicons/react/24/outline';

export type SortField = 'date' | 'sender' | 'platform' | 'unread';
export type SortOrder = 'asc' | 'desc';

interface SortOption {
  field: SortField;
  order: SortOrder;
  label: string;
}

const sortOptions: SortOption[] = [
  { field: 'date', order: 'desc', label: 'Newest First' },
  { field: 'date', order: 'asc', label: 'Oldest First' },
  { field: 'sender', order: 'asc', label: 'Sender (A-Z)' },
  { field: 'sender', order: 'desc', label: 'Sender (Z-A)' },
  { field: 'platform', order: 'asc', label: 'Platform (A-Z)' },
  { field: 'platform', order: 'desc', label: 'Platform (Z-A)' },
  { field: 'unread', order: 'desc', label: 'Unread First' },
  { field: 'unread', order: 'asc', label: 'Read First' },
];

interface SortDropdownProps {
  value: { field: SortField; order: SortOrder };
  onChange: (field: SortField, order: SortOrder) => void;
}

export default function SortDropdown({ value, onChange }: SortDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentOption = sortOptions.find(
    (opt) => opt.field === value.field && opt.order === value.order
  ) || sortOptions[0];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (option: SortOption) => {
    onChange(option.field, option.order);
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900"
      >
        <ArrowsUpDownIcon className="w-4 h-4 text-gray-500 dark:text-gray-400" />
        <span>{currentOption.label}</span>
        <ChevronDownIcon 
          className={`w-4 h-4 text-gray-500 dark:text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} 
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 z-10 mt-2 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg animate-fade-in">
          <div className="py-1">
            {sortOptions.map((option, index) => (
              <button
                key={`${option.field}-${option.order}`}
                onClick={() => handleSelect(option)}
                className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${
                  option.field === value.field && option.order === value.order
                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-medium'
                    : 'text-gray-700 dark:text-gray-300'
                } ${index === 0 ? 'rounded-t-lg' : ''} ${
                  index === sortOptions.length - 1 ? 'rounded-b-lg' : ''
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
