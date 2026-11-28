import React from 'react';
import { Search, Sun, Moon, Database, RefreshCw } from 'lucide-react';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit?: () => void;
  onSeedData?: () => void;
  onResetData?: () => void;
  isSeeding?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onSeedData,
  onResetData,
  isSeeding = false
}) => {
  const [isDarkMode, setIsDarkMode] = React.useState(false);

  const toggleTheme = () => {
    setIsDarkMode(!isDarkMode);
    // Visual toggle
    document.documentElement.classList.toggle('dark');
  };

  return (
    <header className="flex items-center justify-between py-4 px-6 mb-2">
      {/* Search Input matching screenshot */}
      <div className="relative w-full max-w-md">
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
          <Search className="w-4 h-4 text-gray-400" />
        </div>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onSearchSubmit && onSearchSubmit()}
          placeholder="Search records, consignments..."
          className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-gray-200/80 text-sm text-gray-800 placeholder-gray-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-all"
        />
      </div>

      {/* Right controls: Demo Seeder, Online Status, Theme Toggle */}
      <div className="flex items-center space-x-3.5">
        {/* Sample Data Quick Toggle for Evaluators */}
        {onSeedData && (
          <button
            onClick={onSeedData}
            disabled={isSeeding}
            title="Load realistic Indian warehouse sample records"
            className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors border border-gray-200"
          >
            <Database className="w-3.5 h-3.5 text-gray-500" />
            <span>{isSeeding ? 'Loading...' : 'Load Sample Data'}</span>
          </button>
        )}

        {/* Online Status Pill */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-white border border-gray-200/80 shadow-sm text-xs font-medium text-gray-700">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Online</span>
        </div>

        {/* Sun/Theme Toggle */}
        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="w-9 h-9 rounded-full bg-white border border-gray-200/80 shadow-sm flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors"
        >
          {isDarkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
