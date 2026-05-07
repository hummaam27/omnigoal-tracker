
import React, { useState, useEffect, useRef } from 'react';
import { GoalCategory, AppData } from './types';
import { LearningGoals } from './components/LearningGoals';
import { BodyTracker } from './components/BodyTracker';
import { ProjectRoadmap } from './components/ProjectRoadmap';
import { Dashboard } from './components/Dashboard';
import { WorkoutTracker } from './components/WorkoutTracker';
import { CodeMaster } from './components/CodeMaster';
import { SettingsPage } from './components/SettingsPage';
import { NewsUpdate } from './components/NewsUpdate';
import { supabase, uploadFullState, fetchFullState } from './services/supabaseClient';
import { BookOpen, Activity, Target, LayoutDashboard, Menu, X, Dumbbell, Terminal, Settings, Cloud, CloudOff, Loader2, Newspaper } from 'lucide-react';

const INITIAL_DATA: AppData = {
  learning: [],
  body: [],
  projects: [],
  workout: null,
  codeMaster: null
};

// localStorage is now just a cache - Supabase is the source of truth
const APP_DATA_KEY = 'omnigoal_tracker_data_v6';

const App: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<GoalCategory>(GoalCategory.DASHBOARD);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'error' | 'offline' | 'loading'>('loading');
  const [healthDataVersion, setHealthDataVersion] = useState(0);
  const lastSyncRef = useRef<string>('');
  const initialLoadDone = useRef(false);

  // Initialize from localStorage cache first (instant load)
  const [data, setData] = useState<AppData>(() => {
    try {
      const saved = localStorage.getItem(APP_DATA_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error("Parse error:", e);
    }
    return INITIAL_DATA;
  });

  // Load from Supabase on mount (source of truth)
  useEffect(() => {
    const loadFromCloud = async () => {
      if (!supabase) {
        setSyncStatus('offline');
        initialLoadDone.current = true;
        return;
      }

      try {
        const cloudData = await fetchFullState();
        if (cloudData) {
          setData(cloudData);
          localStorage.setItem(APP_DATA_KEY, JSON.stringify(cloudData));
          console.log('✅ Loaded all data from Supabase');
        }
        setSyncStatus('synced');
      } catch (e) {
        console.error('Failed to load from Supabase:', e);
        setSyncStatus('offline');
      }
      initialLoadDone.current = true;
    };

    loadFromCloud();
  }, []);

  // Auto-sync to Supabase whenever data changes (with debounce)
  useEffect(() => {
    // Skip initial load to avoid overwriting cloud data
    if (!initialLoadDone.current) return;

    // Always save to localStorage as cache
    try {
      localStorage.setItem(APP_DATA_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }

    // Debounced sync to Supabase
    const dataHash = JSON.stringify(data);
    if (lastSyncRef.current === dataHash) return;

    if (!supabase) {
      setSyncStatus('offline');
      return;
    }

    const syncTimeout = setTimeout(async () => {
      setSyncStatus('syncing');
      try {
        await uploadFullState(data);
        lastSyncRef.current = dataHash;
        setSyncStatus('synced');
        console.log('✅ All data synced to Supabase');
      } catch (e) {
        console.error('Failed to sync to Supabase:', e);
        setSyncStatus('error');
      }
    }, 1500); // 1.5 second debounce

    return () => clearTimeout(syncTimeout);
  }, [data]);

  const setLearning = (updater: React.SetStateAction<typeof data.learning>) => setData(prev => ({ ...prev, learning: typeof updater === 'function' ? updater(prev.learning) : updater }));
  const setBody = (updater: React.SetStateAction<typeof data.body>) => setData(prev => ({ ...prev, body: typeof updater === 'function' ? updater(prev.body) : updater }));
  const setProjects = (updater: React.SetStateAction<typeof data.projects>) => setData(prev => ({ ...prev, projects: typeof updater === 'function' ? updater(prev.projects) : updater }));

  const NavItem = ({ category, icon: Icon, label, colorClass }: any) => {
    const isActive = activeCategory === category;
    return (
      <button
        onClick={() => setActiveCategory(category)}
        className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive ? `${colorClass} shadow-md font-bold scale-105` : 'text-slate-500 hover:bg-orange-50'}`}
      >
        <Icon size={20} className={isActive ? 'text-current' : 'text-slate-400'} />
        <span className={`text-sm ${!sidebarOpen && 'hidden'}`}>{label}</span>
      </button>
    );
  };

  return (
    <div className="flex h-screen bg-[#FFF8F0] overflow-hidden text-slate-800">
      <aside className={`flex flex-col bg-white border-r border-stone-200 transition-all ${sidebarOpen ? 'w-64' : 'w-20'} shadow-lg`}>
        <div className="p-6 flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-tr from-rose-400 to-orange-400 rounded-xl shadow-md" />
          {sidebarOpen && <span className="text-xl font-bold">OmniGoal</span>}
        </div>
        <nav className="flex-1 px-4 space-y-2">
          <NavItem category={GoalCategory.DASHBOARD} icon={LayoutDashboard} label="Dashboard" colorClass="bg-rose-100 text-rose-800" />
          <NavItem category={GoalCategory.CODE_MASTER} icon={Terminal} label="Code Master" colorClass="bg-slate-200 text-slate-900" />
          <NavItem category={GoalCategory.WORKOUT} icon={Dumbbell} label="Workout Lab" colorClass="bg-amber-100 text-amber-800" />
          <NavItem category={GoalCategory.BODY} icon={Activity} label="Health" colorClass="bg-emerald-100 text-emerald-800" />
          <NavItem category={GoalCategory.LEARNING} icon={BookOpen} label="Learning" colorClass="bg-violet-100 text-violet-800" />
          <NavItem category={GoalCategory.PROJECTS} icon={Target} label="Projects" colorClass="bg-blue-100 text-blue-800" />
          <NavItem category={GoalCategory.NEWS_UPDATE} icon={Newspaper} label="News Update" colorClass="bg-orange-100 text-orange-800" />
        </nav>
        <div className="p-4 border-t border-stone-100 space-y-2">
           {/* Sync Status Indicator */}
           <div className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold ${
             syncStatus === 'synced' ? 'bg-emerald-50 text-emerald-600' :
             syncStatus === 'syncing' ? 'bg-blue-50 text-blue-600' :
             syncStatus === 'loading' ? 'bg-slate-50 text-slate-400' :
             syncStatus === 'error' ? 'bg-rose-50 text-rose-600' :
             'bg-amber-50 text-amber-600'
           }`}>
             {syncStatus === 'synced' && <><Cloud size={14} /> {sidebarOpen && 'Saved to Cloud'}</>}
             {syncStatus === 'syncing' && <><Loader2 size={14} className="animate-spin" /> {sidebarOpen && 'Syncing...'}</>}
             {syncStatus === 'loading' && <><Loader2 size={14} className="animate-spin" /> {sidebarOpen && 'Loading...'}</>}
             {syncStatus === 'error' && <><CloudOff size={14} /> {sidebarOpen && 'Sync Error'}</>}
             {syncStatus === 'offline' && <><CloudOff size={14} /> {sidebarOpen && 'Offline Mode'}</>}
           </div>
           <NavItem category={GoalCategory.SETTINGS} icon={Settings} label="Settings" colorClass="bg-slate-100 text-slate-800" />
           <button onClick={() => setSidebarOpen(!sidebarOpen)} className="w-full flex justify-center p-2 rounded-xl text-slate-400 hover:bg-slate-50 mt-2">{sidebarOpen ? <X size={20}/> : <Menu size={20}/>}</button>
        </div>
      </aside>

      <main className="flex-1 overflow-hidden bg-[#FFF8F0]">
        <div className="h-full overflow-y-auto custom-scrollbar">
          {activeCategory === GoalCategory.DASHBOARD && <Dashboard data={data} onChangeCategory={setActiveCategory} />}
          {activeCategory === GoalCategory.LEARNING && <LearningGoals topics={data.learning} setTopics={setLearning} />}
          {activeCategory === GoalCategory.BODY && <BodyTracker metrics={data.body} setMetrics={setBody} healthDataVersion={healthDataVersion} />}
          {activeCategory === GoalCategory.PROJECTS && <ProjectRoadmap boards={data.projects} setBoards={setProjects} />}
          {activeCategory === GoalCategory.WORKOUT && <WorkoutTracker data={data} setData={setData} />}
          {activeCategory === GoalCategory.CODE_MASTER && <CodeMaster data={data} setData={setData} />}
          {activeCategory === GoalCategory.NEWS_UPDATE && <NewsUpdate />}
          {activeCategory === GoalCategory.SETTINGS && <SettingsPage data={data} setData={setData} onHealthSync={() => setHealthDataVersion(v => v + 1)} />}
        </div>
      </main>
    </div>
  );
};

export default App;
