import React from 'react';
import {
  LayoutDashboard,
  Mic,
  FileText,
  AlertTriangle,
  BarChart3,
  Settings,
  ChevronDown,
  Sparkles,
  ArrowRight
} from 'lucide-react';

export type NavTab = 'overview' | 'new-receiving' | 'records' | 'discrepancies' | 'reports' | 'settings';

interface SidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  discrepancyCount?: number;
  userName?: string;
  userRole?: string;
  voiceEngineStatus?: {
    configured: boolean;
    provider: string;
  } | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  discrepancyCount = 0,
  userName = 'Ravi Kumar',
  userRole = 'Warehouse Staff',
  voiceEngineStatus
}) => {
  const navItems = [
    { id: 'overview' as NavTab, label: 'Overview', icon: LayoutDashboard },
    { id: 'new-receiving' as NavTab, label: 'New Receiving', icon: Mic },
    { id: 'records' as NavTab, label: 'Records', icon: FileText },
    {
      id: 'discrepancies' as NavTab,
      label: 'Discrepancies',
      icon: AlertTriangle,
      badge: discrepancyCount > 0 ? discrepancyCount : null
    },
    { id: 'reports' as NavTab, label: 'Reports', icon: BarChart3 },
    { id: 'settings' as NavTab, label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 h-[calc(100vh-2rem)] m-4 rounded-3xl glass-sidebar flex flex-col justify-between p-5 text-white shadow-glass select-none shrink-0 relative overflow-hidden transition-all duration-300">
      {/* Background aesthetic glass highlight & specular reflection */}
      <div className="absolute -top-24 -left-24 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none" />
      <div className="absolute bottom-10 -right-20 w-40 h-40 bg-white/5 rounded-full blur-xl pointer-events-none" />

      {/* Brand Header */}
      <div>
        <div className="px-2 py-3 mb-6">
          <div className="flex items-center space-x-3">
            {/* Audio Wave Icon */}
            <div className="flex items-center space-x-1">
              <span className="w-1 h-3 bg-white rounded-full animate-pulse" />
              <span className="w-1 h-5 bg-white rounded-full" />
              <span className="w-1.5 h-6 bg-white rounded-full" />
              <span className="w-1 h-4 bg-white rounded-full" />
              <span className="w-1 h-2 bg-white rounded-full" />
            </div>
            <span className="text-2xl font-bold tracking-tight text-white flex items-center">
              DICHO<span className="text-gray-400">.</span>
            </span>
          </div>
          {/* Descriptive label matching prompt */}
          <div className="text-[10px] font-semibold text-gray-400 tracking-wider uppercase mt-1 pl-0.5">
            Warehouse Intelligence
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-medium transition-all duration-200 group ${
                  isActive
                    ? 'bg-white/15 text-white shadow-inner backdrop-blur-md border border-white/15'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center space-x-3.5">
                  <Icon
                    className={`w-4 h-4 transition-transform duration-200 group-hover:scale-110 ${
                      isActive ? 'text-white' : 'text-gray-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-red-500/90 text-white border border-red-400/40">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section */}
      <div className="space-y-4 pt-4 border-t border-white/10">
        {/* Voice Engine Indicator Badge */}
        <div className="px-3.5 py-2 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-between text-[11px]">
          <div className="flex items-center space-x-2">
            <span
              className={`w-2 h-2 rounded-full ${
                voiceEngineStatus?.configured ? 'bg-emerald-400 animate-pulse' : 'bg-gray-400'
              }`}
            />
            <span className="text-gray-300 font-medium">
              {voiceEngineStatus?.configured ? 'ElevenLabs Active' : 'Fallback Engine'}
            </span>
          </div>
          <span className="text-gray-500 text-[10px]">
            {voiceEngineStatus?.configured ? 'Scribe v3' : 'Local'}
          </span>
        </div>

        {/* Work Faster Prompt Card */}
        <div 
          onClick={() => onTabChange('new-receiving')}
          className="p-3.5 rounded-2xl bg-white/5 border border-white/5 hover:border-white/15 cursor-pointer transition-all duration-200 group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-xs font-semibold text-gray-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Work faster.</span>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-gray-400 group-hover:translate-x-1 group-hover:text-white transition-all" />
          </div>
          <p className="text-[11px] text-gray-400 mt-1">Speak more. Type less.</p>
        </div>

        {/* User Profile Card */}
        <div 
          onClick={() => onTabChange('settings')}
          className="flex items-center justify-between p-2 rounded-2xl hover:bg-white/5 cursor-pointer transition-colors"
        >
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center font-bold text-xs tracking-wider text-white">
              {userName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'RK'}
            </div>
            <div className="text-left">
              <div className="text-xs font-semibold text-white leading-tight">{userName}</div>
              <div className="text-[10px] text-gray-400">{userRole}</div>
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-gray-400" />
        </div>
      </div>
    </aside>
  );
};
