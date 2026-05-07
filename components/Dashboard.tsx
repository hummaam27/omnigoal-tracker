
import React, { useEffect, useState } from 'react';
import { AppData, GoalCategory, HealthTimeseriesRow, DerivedDailyData } from '../types';
import { ArrowRight, Brain, Activity, Target, Wifi, AlertTriangle, CheckCircle2, Table2, RefreshCw, Settings, LogOut, Dumbbell, Code2, Sparkles, TrendingUp } from 'lucide-react';
import { supabase, clearManualKeys } from '../services/supabaseClient';
import { getHealthData } from '../services/db';
import { calculateDerivedData } from '../services/healthDerived';
import AIBriefing from './AIBriefing';

interface DashboardProps {
  data: AppData;
  onChangeCategory: (category: GoalCategory) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ data, onChangeCategory }) => {
  const [cloudStatus, setCloudStatus] = useState<'checking' | 'connected' | 'error' | 'no-keys' | 'no-table'>('checking');
  const [errorMsg, setErrorMsg] = useState('');
  const [healthTimeseries, setHealthTimeseries] = useState<HealthTimeseriesRow[]>([]);
  const [derivedData, setDerivedData] = useState<DerivedDailyData[]>([]);
  const [showAIBriefing, setShowAIBriefing] = useState(false);

  const checkConnection = async () => {
    setCloudStatus('checking');
    if (!supabase) {
      setCloudStatus('no-keys');
      return;
    }
    try {
      const { error } = await supabase.from('app_state').select('id').limit(1).single();
      
      if (!error || error.code === 'PGRST116') {
        setCloudStatus('connected');
        setErrorMsg('');
      } 
      else if (error.code === '42P01') {
        setCloudStatus('no-table');
        setErrorMsg("Tables missing. Run SQL script in Supabase.");
      }
      else {
        setCloudStatus('error');
        setErrorMsg(error.message || error.code || 'Unknown error');
      }
    } catch (e: any) {
      setCloudStatus('error');
      setErrorMsg(e.message);
    }
  };

  const loadHealthData = async () => {
    try {
      const healthData = await getHealthData();
      if (healthData?.timeseries) {
        setHealthTimeseries(healthData.timeseries);
        const derived = calculateDerivedData(healthData.timeseries);
        setDerivedData(derived);
      }
    } catch (error) {
      console.error('Failed to load health data:', error);
    }
  };

  useEffect(() => {
    checkConnection();
    loadHealthData();
  }, []);

  const allLearningItems = data.learning.flatMap(t => t.items);
  const completedLearning = allLearningItems.filter(i => i.completed).length;
  const totalLearning = allLearningItems.length;
  const learningProgress = totalLearning > 0 ? (completedLearning / totalLearning) * 100 : 0;
  
  const latestSleep = data.body.length > 0 ? data.body[data.body.length - 1].sleepHours : 'N/A';

  const currentQ = 'Q' + Math.floor((new Date().getMonth() + 3) / 3);
  
  const allProjects = data.projects.flatMap(board => board.goals);
  const activeProjects = allProjects.filter(p => p.quarter === currentQ).length;
  const completedProjects = allProjects.filter(p => p.status === 'completed').length;

  // Workout stats
  const workoutSessions = data.workout?.sessions || [];
  const completedWorkouts = workoutSessions.filter(s => s.status === 'completed').length;
  const workoutStreak = calculateWorkoutStreak(workoutSessions);

  // Code Master stats
  const codeProgress = data.codeMaster;
  const totalXP = (codeProgress?.sql.xp || 0) + (codeProgress?.dax.xp || 0) + (codeProgress?.python.xp || 0);
  const avgLevel = codeProgress ? Math.round(((codeProgress.sql.level + codeProgress.dax.level + codeProgress.python.level) / 3) * 10) / 10 : 0;

  // Health stats from derived data
  const latestDerived = derivedData.length > 0 ? derivedData[derivedData.length - 1] : null;
  const recoveryScore = latestDerived?.recovery_score;
  const readinessLabel = latestDerived?.readiness?.label;
  const readinessColor = latestDerived?.readiness?.color;

  function calculateWorkoutStreak(sessions: typeof workoutSessions): number {
    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    for (let i = 0; i < 30; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(today.getDate() - i);
      const dateStr = checkDate.toISOString().split('T')[0];
      
      const hasCompleted = sessions.some(s => s.date === dateStr && s.status === 'completed');
      if (hasCompleted) {
        streak++;
      } else if (i > 0) {
        break;
      }
    }
    return streak;
  }

  return (
    <div className="p-4 md:p-8 h-full bg-[#FFF8F0] text-slate-800 overflow-y-auto custom-scrollbar relative">
      <div className="max-w-6xl mx-auto pb-10">
        
        {/* Header with Cloud Status */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <div>
             <h1 className="text-3xl md:text-4xl font-black mb-2 text-slate-900 tracking-tight">Welcome Back</h1>
             <p className="text-slate-500 font-bold text-base md:text-lg">Your focus area for today.</p>
          </div>
          
          {/* Connection Indicator */}
          <div className="flex items-center gap-2">
            {/* AI Coach Button */}
            <button
              onClick={() => setShowAIBriefing(!showAIBriefing)}
              className={`flex items-center gap-2 px-4 py-2 rounded-2xl border transition-all font-bold ${
                showAIBriefing 
                  ? 'bg-violet-600 border-violet-600 text-white' 
                  : 'bg-gradient-to-r from-violet-100 to-indigo-100 border-violet-200 text-violet-700 hover:from-violet-200 hover:to-indigo-200'
              }`}
            >
              <Sparkles size={18} />
              <span className="text-sm">AI Coach</span>
            </button>

            <div 
                onClick={() => onChangeCategory(GoalCategory.SETTINGS)}
                className={`flex items-center gap-3 px-4 py-2 rounded-2xl border transition-all cursor-pointer hover:opacity-80 active:scale-95 ${
                cloudStatus === 'connected' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 
                cloudStatus === 'error' ? 'bg-rose-50 border-rose-200 text-rose-800' : 
                cloudStatus === 'no-table' ? 'bg-amber-50 border-amber-200 text-amber-800' :
                'bg-slate-50 border-slate-200 text-slate-500'
            }`}>
                {cloudStatus === 'checking' && <Wifi size={18} className="animate-pulse" />}
                {cloudStatus === 'connected' && <CheckCircle2 size={18} className="text-emerald-500" />}
                {cloudStatus === 'error' && <AlertTriangle size={18} className="text-rose-500" />}
                {cloudStatus === 'no-keys' && <Settings size={18} />}
                {cloudStatus === 'no-table' && <Table2 size={18} className="text-amber-500" />}
                
                <div className="flex flex-col">
                <span className="text-xs font-black uppercase tracking-widest">
                    {cloudStatus === 'connected' ? 'Systems Online' : 
                    cloudStatus === 'error' ? 'Connection Error' : 
                    cloudStatus === 'no-table' ? 'Tables Missing' :
                    cloudStatus === 'no-keys' ? 'Setup Connection' : 'Connecting...'}
                </span>
                {errorMsg && <span className="text-[10px] font-bold opacity-60 max-w-[150px] truncate" title={errorMsg}>{errorMsg}</span>}
                </div>
            </div>
            
            {/* Retry Button */}
            {cloudStatus !== 'connected' && cloudStatus !== 'checking' && (
                <button 
                    onClick={checkConnection}
                    className="p-2 bg-white border border-stone-200 rounded-xl hover:bg-stone-50 text-slate-500"
                    title="Retry Connection"
                >
                    <RefreshCw size={18} />
                </button>
            )}

            {/* Emergency Clear Button - Only shows on error to help user escape bad state */}
            {(cloudStatus === 'error' || cloudStatus === 'no-keys') && (
                <button 
                    onClick={clearManualKeys}
                    className="p-2 bg-white border border-rose-200 rounded-xl hover:bg-rose-50 text-rose-500"
                    title="Clear saved keys & Reload"
                >
                    <LogOut size={18} />
                </button>
            )}
          </div>
        </div>

        {/* AI Briefing Panel */}
        {showAIBriefing && (
          <div className="mb-8">
            <AIBriefing 
              data={data} 
              healthTimeseries={healthTimeseries} 
              derivedData={derivedData} 
            />
          </div>
        )}

        {/* Quick Stats Row */}
        {latestDerived && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            {/* Recovery Score */}
            <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <div className={`w-2 h-2 rounded-full ${
                  readinessColor === 'green' ? 'bg-emerald-500' :
                  readinessColor === 'yellow' ? 'bg-amber-500' : 'bg-red-500'
                }`} />
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Recovery</span>
              </div>
              <div className="text-2xl font-black text-slate-800">{recoveryScore ?? '--'}<span className="text-sm text-slate-400">/100</span></div>
              <div className="text-xs font-bold text-slate-500 mt-1">{readinessLabel || 'No data'}</div>
            </div>

            {/* Workout Streak */}
            <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <Dumbbell size={12} className="text-emerald-500" />
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Streak</span>
              </div>
              <div className="text-2xl font-black text-slate-800">{workoutStreak}<span className="text-sm text-slate-400"> days</span></div>
              <div className="text-xs font-bold text-slate-500 mt-1">{completedWorkouts} total sessions</div>
            </div>

            {/* Code XP */}
            <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <Code2 size={12} className="text-amber-500" />
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Code XP</span>
              </div>
              <div className="text-2xl font-black text-slate-800">{totalXP.toLocaleString()}</div>
              <div className="text-xs font-bold text-slate-500 mt-1">Avg Level {avgLevel}</div>
            </div>

            {/* Projects Done */}
            <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp size={12} className="text-violet-500" />
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Completed</span>
              </div>
              <div className="text-2xl font-black text-slate-800">{completedProjects}</div>
              <div className="text-xs font-bold text-slate-500 mt-1">project goals</div>
            </div>
          </div>
        )}

        {/* Bento Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          
          {/* Learning Card */}
          <div 
            onClick={() => onChangeCategory(GoalCategory.LEARNING)}
            className="bg-white p-6 rounded-[32px] border border-stone-200 shadow-sm hover:shadow-xl hover:border-violet-200 hover:-translate-y-1 cursor-pointer transition-all group"
          >
            <div className="flex justify-between items-start mb-6">
              <div className="p-3 bg-violet-100 rounded-2xl text-violet-600 border border-violet-200">
                <Brain size={24} />
              </div>
              <ArrowRight className="text-slate-300 group-hover:text-violet-500 transition-colors" size={20} />
            </div>
            <h3 className="text-base font-black mb-1 text-slate-800">Learning Stacks</h3>
            <div className="text-3xl font-black mb-4 text-violet-600">
                {completedLearning}
                <span className="text-slate-300 text-lg ml-1 font-bold">/{totalLearning}</span>
            </div>
            <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden mb-2">
              <div className="bg-violet-500 h-full transition-all duration-700 rounded-full" style={{ width: `${learningProgress}%` }}></div>
            </div>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Mastery Progress</p>
          </div>

          {/* Body Card */}
          <div 
            onClick={() => onChangeCategory(GoalCategory.BODY)}
            className="bg-white p-6 rounded-[32px] border border-stone-200 shadow-sm hover:shadow-xl hover:border-emerald-200 hover:-translate-y-1 cursor-pointer transition-all group"
          >
             <div className="flex justify-between items-start mb-6">
              <div className="p-3 bg-emerald-100 rounded-2xl text-emerald-600 border border-emerald-200">
                <Activity size={24} />
              </div>
              <ArrowRight className="text-slate-300 group-hover:text-emerald-500 transition-colors" size={20} />
            </div>
            <h3 className="text-base font-black mb-1 text-slate-800">Health Pulse</h3>
            <div className="flex items-center gap-6 mt-2 mb-4">
               <div>
                  <div className="text-2xl font-black text-slate-800">{latestDerived?.sleep_hours?.toFixed(1) || latestSleep || '--'}</div>
                  <div className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Sleep (hrs)</div>
               </div>
               <div className="w-px h-8 bg-slate-100"></div>
               <div>
                  <div className="text-2xl font-black text-slate-800">{latestDerived?.tdee_kcal?.toLocaleString() || '--'}</div>
                  <div className="text-[10px] text-slate-400 font-black uppercase tracking-widest">TDEE</div>
               </div>
            </div>
            {latestDerived?.readiness && (
              <div className={`text-xs font-bold px-3 py-1.5 rounded-full inline-block ${
                latestDerived.readiness.color === 'green' ? 'text-emerald-600 bg-emerald-50' :
                latestDerived.readiness.color === 'yellow' ? 'text-amber-600 bg-amber-50' :
                'text-red-600 bg-red-50'
              }`}>
                {latestDerived.readiness.label}
              </div>
            )}
          </div>

          {/* Workout Card */}
          <div 
            onClick={() => onChangeCategory(GoalCategory.WORKOUT)}
            className="bg-white p-6 rounded-[32px] border border-stone-200 shadow-sm hover:shadow-xl hover:border-emerald-200 hover:-translate-y-1 cursor-pointer transition-all group"
          >
            <div className="flex justify-between items-start mb-6">
              <div className="p-3 bg-emerald-100 rounded-2xl text-emerald-600 border border-emerald-200">
                <Dumbbell size={24} />
              </div>
              <ArrowRight className="text-slate-300 group-hover:text-emerald-500 transition-colors" size={20} />
            </div>
            <h3 className="text-base font-black mb-1 text-slate-800">Workout Program</h3>
            <div className="text-3xl font-black mb-4 text-emerald-600">
                {workoutStreak}
                <span className="text-slate-300 text-lg ml-2 font-bold">day streak</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${Math.min(100, (completedWorkouts / 30) * 100)}%` }}></div>
              </div>
              <span className="text-xs font-bold text-slate-400">{completedWorkouts}/30</span>
            </div>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-2">Monthly Sessions</p>
          </div>

          {/* Projects Card */}
          <div 
            onClick={() => onChangeCategory(GoalCategory.PROJECTS)}
            className="bg-white p-6 rounded-[32px] border border-stone-200 shadow-sm hover:shadow-xl hover:border-amber-200 hover:-translate-y-1 cursor-pointer transition-all group"
          >
            <div className="flex justify-between items-start mb-6">
              <div className="p-3 bg-amber-100 rounded-2xl text-amber-600 border border-amber-200">
                <Target size={24} />
              </div>
              <ArrowRight className="text-slate-300 group-hover:text-amber-500 transition-colors" size={20} />
            </div>
            <h3 className="text-base font-black mb-1 text-slate-800">Roadmap Velocity</h3>
            <div className="text-3xl font-black mb-4 text-amber-600">
                {activeProjects}
                <span className="text-slate-300 text-lg ml-2 font-bold">Active in {currentQ}</span>
            </div>
            <div className="flex gap-1.5">
               {[1, 2, 3, 4].map((q) => (
                 <div key={q} className={`h-1.5 flex-1 rounded-full ${'Q'+q === currentQ ? 'bg-amber-400' : 'bg-slate-100'}`}></div>
               ))}
            </div>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-3">Quarterly Coverage</p>
          </div>

          {/* Code Master Card */}
          <div 
            onClick={() => onChangeCategory(GoalCategory.CODE_MASTER)}
            className="bg-white p-6 rounded-[32px] border border-stone-200 shadow-sm hover:shadow-xl hover:border-amber-200 hover:-translate-y-1 cursor-pointer transition-all group sm:col-span-2 lg:col-span-2"
          >
            <div className="flex justify-between items-start mb-6">
              <div className="p-3 bg-amber-100 rounded-2xl text-amber-600 border border-amber-200">
                <Code2 size={24} />
              </div>
              <ArrowRight className="text-slate-300 group-hover:text-amber-500 transition-colors" size={20} />
            </div>
            <h3 className="text-base font-black mb-1 text-slate-800">Code Master Arena</h3>
            <div className="grid grid-cols-3 gap-4 mt-4">
              <div className="text-center">
                <div className="text-2xl font-black text-blue-600">{codeProgress?.sql.level || 1}</div>
                <div className="text-[10px] text-slate-400 font-black uppercase tracking-widest">SQL</div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2 overflow-hidden">
                  <div className="bg-blue-500 h-full rounded-full" style={{ width: `${((codeProgress?.sql.xp || 0) % 100)}%` }}></div>
                </div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-black text-emerald-600">{codeProgress?.dax.level || 1}</div>
                <div className="text-[10px] text-slate-400 font-black uppercase tracking-widest">DAX</div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2 overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${((codeProgress?.dax.xp || 0) % 100)}%` }}></div>
                </div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-black text-amber-600">{codeProgress?.python.level || 1}</div>
                <div className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Python</div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2 overflow-hidden">
                  <div className="bg-amber-500 h-full rounded-full" style={{ width: `${((codeProgress?.python.xp || 0) % 100)}%` }}></div>
                </div>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Total XP: {totalXP.toLocaleString()}</span>
              <span className="text-xs font-bold text-slate-500">{codeProgress?.history.length || 0} challenges completed</span>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
