import React from 'react';
import { 
  AlertTriangle, 
  Info, 
  CheckCircle2, 
  AlertOctagon,
  X,
  ChevronRight,
  Bell
} from 'lucide-react';
import { SmartAlert, GoalCategory } from '../types';

interface SmartAlertsProps {
  alerts: SmartAlert[];
  onDismiss: (id: string) => void;
  onAction: (category: GoalCategory) => void;
}

export const SmartAlerts: React.FC<SmartAlertsProps> = ({ alerts, onDismiss, onAction }) => {
  if (alerts.length === 0) return null;

  const getAlertStyles = (type: SmartAlert['type']) => {
    switch (type) {
      case 'critical':
        return {
          bg: 'bg-red-50',
          border: 'border-red-200',
          icon: <AlertOctagon className="text-red-500" size={20} />,
          titleColor: 'text-red-800',
          textColor: 'text-red-600'
        };
      case 'warning':
        return {
          bg: 'bg-amber-50',
          border: 'border-amber-200',
          icon: <AlertTriangle className="text-amber-500" size={20} />,
          titleColor: 'text-amber-800',
          textColor: 'text-amber-600'
        };
      case 'success':
        return {
          bg: 'bg-emerald-50',
          border: 'border-emerald-200',
          icon: <CheckCircle2 className="text-emerald-500" size={20} />,
          titleColor: 'text-emerald-800',
          textColor: 'text-emerald-600'
        };
      case 'info':
      default:
        return {
          bg: 'bg-blue-50',
          border: 'border-blue-200',
          icon: <Info className="text-blue-500" size={20} />,
          titleColor: 'text-blue-800',
          textColor: 'text-blue-600'
        };
    }
  };

  const getCategoryBadge = (category: SmartAlert['category']) => {
    const colors: Record<string, string> = {
      health: 'bg-red-100 text-red-700',
      fitness: 'bg-emerald-100 text-emerald-700',
      learning: 'bg-violet-100 text-violet-700',
      projects: 'bg-amber-100 text-amber-700',
      code: 'bg-blue-100 text-blue-700',
      system: 'bg-slate-100 text-slate-700'
    };
    return colors[category] || colors.system;
  };

  // Show only top 3 alerts
  const visibleAlerts = alerts.slice(0, 3);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-2">
        <Bell size={16} className="text-slate-400" />
        <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Smart Alerts</span>
        {alerts.length > 3 && (
          <span className="text-xs font-bold text-slate-400">+{alerts.length - 3} more</span>
        )}
      </div>

      {visibleAlerts.map((alert) => {
        const styles = getAlertStyles(alert.type);
        
        return (
          <div 
            key={alert.id}
            className={`${styles.bg} ${styles.border} border rounded-2xl p-4 relative group transition-all hover:shadow-md`}
          >
            {/* Dismiss Button */}
            <button
              onClick={() => onDismiss(alert.id)}
              className="absolute top-3 right-3 p-1 rounded-lg hover:bg-white/50 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <X size={14} className="text-slate-400" />
            </button>

            <div className="flex gap-3">
              <div className="mt-0.5">{styles.icon}</div>
              <div className="flex-1 pr-6">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className={`font-bold ${styles.titleColor}`}>{alert.title}</h4>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${getCategoryBadge(alert.category)}`}>
                    {alert.category}
                  </span>
                </div>
                <p className={`text-sm ${styles.textColor}`}>{alert.message}</p>
                
                {alert.actionLabel && alert.actionCategory && (
                  <button
                    onClick={() => onAction(alert.actionCategory!)}
                    className={`mt-2 flex items-center gap-1 text-sm font-bold ${styles.titleColor} hover:underline`}
                  >
                    {alert.actionLabel}
                    <ChevronRight size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default SmartAlerts;
