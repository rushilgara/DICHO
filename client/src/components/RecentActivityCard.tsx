import React from 'react';
import { Clock, ArrowRight, Activity } from 'lucide-react';
import { ActivityLog } from '../types';

interface RecentActivityCardProps {
  activities: ActivityLog[];
  onViewAll?: () => void;
  onSelectRecord?: (recordId: number) => void;
}

export const RecentActivityCard: React.FC<RecentActivityCardProps> = ({
  activities,
  onViewAll,
  onSelectRecord
}) => {
  // Format relative timestamp
  const formatTimeAgo = (dateStr: string) => {
    try {
      const diffMs = Date.now() - new Date(dateStr).getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return 'just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      return `${Math.floor(diffHours / 24)}d ago`;
    } catch {
      return 'recently';
    }
  };

  // If no database activity exists yet, display clean true empty state
  if (!activities || activities.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card p-6">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
          <div className="flex items-center space-x-2 text-xs font-bold text-gray-900">
            <Clock className="w-3.5 h-3.5 text-gray-500" />
            <span>Recent Activity</span>
          </div>
        </div>
        <div className="py-6 text-center">
          <Activity className="w-8 h-8 mx-auto text-gray-300 mb-2 opacity-60" />
          <p className="text-xs font-semibold text-gray-700">No activity recorded yet</p>
          <p className="text-[11px] text-gray-400 max-w-xs mx-auto mt-1 leading-relaxed">
            Confirmed shipments, supervisor sign-offs, and discrepancy logs will appear here.
          </p>
        </div>
      </div>
    );
  }

  const displayActivities = activities.slice(0, 5);

  return (
    <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card p-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-3">
        <div className="flex items-center space-x-2 text-xs font-bold text-gray-900">
          <Clock className="w-3.5 h-3.5 text-gray-500" />
          <span>Recent Activity</span>
        </div>
        {onViewAll && (
          <button
            onClick={onViewAll}
            className="text-[11px] font-semibold text-gray-500 hover:text-gray-900 flex items-center space-x-1 transition-colors"
          >
            <span>View All</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* List of real activity entries from SQLite */}
      <div className="space-y-3">
        {displayActivities.map((act) => {
          const dotColor =
            act.severity === 'success'
              ? 'bg-emerald-500'
              : act.severity === 'error'
              ? 'bg-red-500'
              : act.severity === 'warning'
              ? 'bg-amber-400'
              : 'bg-blue-500';

          return (
            <div
              key={act.id}
              onClick={() => act.record_id && onSelectRecord && onSelectRecord(act.record_id)}
              className={`flex items-start justify-between text-xs py-1 group ${
                act.record_id ? 'cursor-pointer hover:bg-gray-50 -mx-2 px-2 rounded-xl transition-colors' : ''
              }`}
            >
              <div className="flex items-start space-x-2.5">
                <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${dotColor}`} />
                <div>
                  <p className="font-semibold text-gray-800 leading-tight group-hover:text-black">
                    {act.title}
                  </p>
                  {act.description && (
                    <p className="text-[10px] text-gray-400 mt-0.5">{act.description}</p>
                  )}
                </div>
              </div>
              <span className="text-[10px] font-medium text-gray-400 shrink-0 ml-2">
                {formatTimeAgo(act.created_at)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
