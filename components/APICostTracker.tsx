import React from 'react';
import { DollarSign, Zap, BarChart3, RefreshCw, Trash2 } from 'lucide-react';
import { getUsageStats, calculateCost, resetUsageStats, MODEL_PRICING } from '../services/openaiService';

interface APICostTrackerProps {
  onRefresh?: () => void;
}

export const APICostTracker: React.FC<APICostTrackerProps> = ({ onRefresh }) => {
  const [stats, setStats] = React.useState(getUsageStats());
  const costs = calculateCost(stats);

  const handleRefresh = () => {
    setStats(getUsageStats());
    onRefresh?.();
  };

  const handleReset = () => {
    if (confirm('Are you sure you want to reset all usage statistics? This cannot be undone.')) {
      resetUsageStats();
      setStats(getUsageStats());
    }
  };

  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(2)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  const formatCost = (cost: number) => {
    if (cost < 0.01) return `$${cost.toFixed(4)}`;
    return `$${cost.toFixed(2)}`;
  };

  // Get last 7 days of usage for mini chart
  const last7Days = stats.history
    .filter(h => {
      const date = new Date(h.timestamp);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return date >= weekAgo;
    })
    .reduce((acc, h) => {
      const date = h.timestamp.split('T')[0];
      acc[date] = (acc[date] || 0) + h.totalTokens;
      return acc;
    }, {} as Record<string, number>);

  const dailyUsage = Object.entries(last7Days).sort((a, b) => a[0].localeCompare(b[0]));
  const maxDaily = Math.max(...Object.values(last7Days), 1);

  return (
    <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-100 rounded-xl">
            <DollarSign className="text-emerald-600" size={20} />
          </div>
          <div>
            <h3 className="font-bold text-slate-800">API Usage & Costs</h3>
            <p className="text-xs text-slate-400">OpenAI {MODEL_PRICING.model}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleRefresh}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            title="Refresh stats"
          >
            <RefreshCw size={16} className="text-slate-400" />
          </button>
          <button
            onClick={handleReset}
            className="p-2 hover:bg-red-50 rounded-lg transition-colors"
            title="Reset stats"
          >
            <Trash2 size={16} className="text-red-400" />
          </button>
        </div>
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-slate-50 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <Zap size={14} className="text-amber-500" />
            <span className="text-xs font-bold text-slate-500 uppercase">Total Tokens</span>
          </div>
          <p className="text-2xl font-black text-slate-800">{formatNumber(stats.totalTokens)}</p>
        </div>

        <div className="bg-slate-50 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 size={14} className="text-blue-500" />
            <span className="text-xs font-bold text-slate-500 uppercase">API Calls</span>
          </div>
          <p className="text-2xl font-black text-slate-800">{stats.totalCalls}</p>
        </div>

        <div className="bg-emerald-50 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <DollarSign size={14} className="text-emerald-500" />
            <span className="text-xs font-bold text-slate-500 uppercase">Est. Cost</span>
          </div>
          <p className="text-2xl font-black text-emerald-600">{formatCost(costs.totalCost)}</p>
        </div>

        <div className="bg-slate-50 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-slate-500 uppercase">Avg/Call</span>
          </div>
          <p className="text-2xl font-black text-slate-800">
            {stats.totalCalls > 0 ? formatNumber(Math.round(stats.totalTokens / stats.totalCalls)) : '0'}
          </p>
        </div>
      </div>

      {/* Token Breakdown */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-blue-50 rounded-xl p-3">
          <p className="text-xs font-bold text-blue-600 mb-1">Input Tokens</p>
          <p className="text-lg font-black text-blue-800">{formatNumber(stats.totalPromptTokens)}</p>
          <p className="text-xs text-blue-500">{formatCost(costs.inputCost)}</p>
        </div>
        <div className="bg-violet-50 rounded-xl p-3">
          <p className="text-xs font-bold text-violet-600 mb-1">Output Tokens</p>
          <p className="text-lg font-black text-violet-800">{formatNumber(stats.totalCompletionTokens)}</p>
          <p className="text-xs text-violet-500">{formatCost(costs.outputCost)}</p>
        </div>
      </div>

      {/* Mini Usage Chart (Last 7 Days) */}
      {dailyUsage.length > 0 && (
        <div className="mb-4">
          <p className="text-xs font-bold text-slate-500 uppercase mb-2">Last 7 Days</p>
          <div className="flex items-end gap-1 h-16">
            {dailyUsage.map(([date, tokens]) => (
              <div
                key={date}
                className="flex-1 bg-emerald-200 rounded-t hover:bg-emerald-300 transition-colors cursor-pointer"
                style={{ height: `${(tokens / maxDaily) * 100}%`, minHeight: '4px' }}
                title={`${date}: ${formatNumber(tokens)} tokens`}
              />
            ))}
          </div>
          <div className="flex justify-between mt-1">
            <span className="text-[10px] text-slate-400">
              {dailyUsage[0]?.[0]?.slice(5) || ''}
            </span>
            <span className="text-[10px] text-slate-400">
              {dailyUsage[dailyUsage.length - 1]?.[0]?.slice(5) || ''}
            </span>
          </div>
        </div>
      )}

      {/* Pricing Info */}
      <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-500">
        <p className="font-bold mb-1">Pricing ({MODEL_PRICING.model})</p>
        <div className="flex justify-between">
          <span>Input: ${MODEL_PRICING.inputPricePerMillion}/1M tokens</span>
          <span>Output: ${MODEL_PRICING.outputPricePerMillion}/1M tokens</span>
        </div>
      </div>
    </div>
  );
};

export default APICostTracker;
