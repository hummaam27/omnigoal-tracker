import React, { useState, useEffect, useRef } from 'react';
import { AppData, BodyMetric } from '../types';
import { supabase, saveManualKeys, clearManualKeys, uploadFullState, fetchFullState, fetchCloudHealthData, getEnvSupabaseUrl, getEnvSupabaseKey } from '../services/supabaseClient';
import { saveHealthData, clearHealthData, getHealthData } from '../services/db';
import { Settings, Cloud, UploadCloud, DownloadCloud, Trash2, Save, AlertTriangle, CheckCircle2, RefreshCw, Database, LogOut, Activity, Wifi, WifiOff } from 'lucide-react';
import APICostTracker from './APICostTracker';

interface SettingsPageProps {
  data: AppData;
  setData: React.Dispatch<React.SetStateAction<AppData>>;
  onHealthSync?: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ data, setData, onHealthSync }) => {
  // Initialize with localStorage first, then env vars as fallback
  const [manualUrl, setManualUrl] = useState(
    localStorage.getItem('MANUAL_SUPABASE_URL') || getEnvSupabaseUrl() || ''
  );
  const [manualKey, setManualKey] = useState(
    localStorage.getItem('MANUAL_SUPABASE_KEY') || getEnvSupabaseKey() || ''
  );
  const [statusMsg, setStatusMsg] = useState<{ text: string, type: 'success' | 'error' | 'info' } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(
    localStorage.getItem('AUTO_SYNC_ENABLED') !== 'false' // Default to true
  );
  const lastSyncRef = useRef<string | null>(null);
  
  // --- Auto-sync when data changes ---
  useEffect(() => {
    if (!supabase || !autoSyncEnabled) return;
    
    // Create a hash of the data to detect changes
    const dataHash = JSON.stringify({
      learning: data.learning,
      projects: data.projects,
      workout: data.workout,
      codeMaster: data.codeMaster
    });
    
    // Skip if data hasn't changed
    if (lastSyncRef.current === dataHash) return;
    lastSyncRef.current = dataHash;
    
    // Debounce: wait 2 seconds after last change before syncing
    const timeoutId = setTimeout(async () => {
      try {
        await uploadFullState(data);
        console.log('✅ Auto-synced to Supabase');
      } catch (e) {
        console.error('Auto-sync failed:', e);
      }
    }, 2000);
    
    return () => clearTimeout(timeoutId);
  }, [data, autoSyncEnabled]);
  
  const toggleAutoSync = () => {
    const newValue = !autoSyncEnabled;
    setAutoSyncEnabled(newValue);
    localStorage.setItem('AUTO_SYNC_ENABLED', String(newValue));
    setStatusMsg({ 
      text: newValue ? "Auto-sync enabled. Changes will sync automatically." : "Auto-sync disabled.", 
      type: 'info' 
    });
  };
  
  // --- 1. Supabase Config ---
  const handleSaveKeys = () => {
    if (!manualUrl || !manualKey) {
      setStatusMsg({ text: "Please enter both URL and Key", type: 'error' });
      return;
    }
    saveManualKeys(manualUrl, manualKey);
    setStatusMsg({ text: "Keys saved. Client reloading...", type: 'success' });
  };

  const handleClearKeys = () => {
    if (confirm("Clear saved keys? This will disconnect Supabase.")) {
        clearManualKeys();
    }
  };

  // --- 2. App State Sync (User Created Data) ---
  const handleAppUpload = async () => {
    setIsLoading(true);
    try {
        await uploadFullState(data);
        setStatusMsg({ text: "Goals, Projects & Workouts saved to Cloud.", type: 'success' });
    } catch (e: any) {
        setStatusMsg({ text: "Upload failed: " + e.message, type: 'error' });
    } finally {
        setIsLoading(false);
    }
  };

  const handleAppDownload = async () => {
    if (!confirm("Overwrite local Goals & Projects with data from Cloud?")) return;
    setIsLoading(true);
    try {
        const cloudData = await fetchFullState();
        if (cloudData) {
            // Preserve the 'body' metrics as those are handled separately
            const mergedData = { ...cloudData, body: data.body };
            setData(mergedData);
            setStatusMsg({ text: "App State downloaded successfully.", type: 'success' });
        } else {
            setStatusMsg({ text: "No app data found in cloud.", type: 'error' });
        }
    } catch (e: any) {
        setStatusMsg({ text: "Download failed: " + e.message, type: 'error' });
    } finally {
        setIsLoading(false);
    }
  };

  // --- 3. Health Data Actions (Read Only from Cloud) ---

  const handleHealthCloudDownload = async () => {
      setIsLoading(true);
      try {
          const { latest, timeseries } = await fetchCloudHealthData();
          console.log('[SettingsPage] Fetched from cloud:', timeseries.length, 'days, last date:', timeseries[timeseries.length-1]?.date);
          if (latest && timeseries.length > 0) {
              // 1. Save to Local IndexedDB (Cache)
              await saveHealthData(latest, timeseries);
              console.log('[SettingsPage] Saved to IndexedDB:', timeseries.length, 'days');
              
              // 2. Verify the save worked by reading back
              const verification = await getHealthData();
              console.log('[SettingsPage] Verification read:', verification?.timeseries?.length, 'days, last date:', verification?.timeseries?.[verification.timeseries.length-1]?.date);
              
              // 3. Update React State for Visualization
              const newBodyMetrics: BodyMetric[] = timeseries.map((row, idx) => ({
                id: `cloud-${idx}`,
                date: row.date,
                weight: row.weight || undefined,
                sleepHours: row.sleep_minutes_asleep ? parseFloat((row.sleep_minutes_asleep / 60).toFixed(1)) : undefined,
              }));
              
              setData(prev => ({ ...prev, body: newBodyMetrics }));
              
              // Signal to BodyTracker to reload from IndexedDB
              onHealthSync?.();
              
              setStatusMsg({ text: `Synced ${timeseries.length} days of health data from Supabase.`, type: 'success' });
          } else {
              setStatusMsg({ text: "No health data found in Supabase yet. (Check GitHub Actions)", type: 'info' });
          }
      } catch (e: any) {
           setStatusMsg({ text: "Health Download Failed: " + e.message, type: 'error' });
      } finally {
          setIsLoading(false);
      }
  };

  const handleClearHealth = async () => {
      if (confirm("Permanently delete all local health cache? (Data remains in Supabase)")) {
          await clearHealthData();
          setData(prev => ({ ...prev, body: [] }));
          setStatusMsg({ text: "Local health cache cleared.", type: 'success' });
      }
  };

  return (
    <div className="p-4 md:p-8 flex flex-col gap-8 h-full overflow-y-auto custom-scrollbar bg-[#FFF8F0] text-slate-800">
        
        <div className="flex items-center gap-3">
            <div className="p-3 bg-slate-900 rounded-2xl text-white">
                <Settings size={28} />
            </div>
            <div>
                <h2 className="text-3xl font-black text-slate-900">Settings & Sync</h2>
                <p className="text-slate-500 font-bold text-sm">Manage cloud connections</p>
            </div>
        </div>

        {statusMsg && (
            <div className={`p-4 rounded-xl flex items-center gap-3 font-bold text-sm animate-in slide-in-from-top-2 ${
                statusMsg.type === 'success' ? 'bg-emerald-100 text-emerald-800' : 
                statusMsg.type === 'error' ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800'
            }`}>
                {statusMsg.type === 'success' ? <CheckCircle2 size={18}/> : <AlertTriangle size={18}/>}
                {statusMsg.text}
            </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            {/* 1. App Data & Cloud Config */}
            <div className="flex flex-col gap-6">
                <section className="bg-white p-8 rounded-[40px] border border-stone-200 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                            <Cloud className="text-emerald-500" /> Cloud Connection
                        </h3>
                        {/* Connection Status */}
                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold ${
                            supabase 
                                ? 'bg-emerald-100 text-emerald-700' 
                                : 'bg-amber-100 text-amber-700'
                        }`}>
                            <div className={`w-2 h-2 rounded-full ${supabase ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                            {supabase ? 'Connected' : 'Disconnected'}
                        </div>
                    </div>
                    
                    <div className="space-y-4 mb-6">
                        <div>
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 block">Supabase Project URL</label>
                            <input 
                                value={manualUrl} 
                                onChange={(e) => setManualUrl(e.target.value)}
                                placeholder="https://xyz.supabase.co" 
                                className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 font-medium outline-none focus:border-emerald-400"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 block">Supabase Anon Key</label>
                            <input 
                                value={manualKey} 
                                onChange={(e) => setManualKey(e.target.value)}
                                type="password"
                                placeholder="eyJhbGciOiJIUzI1NiIsInR..." 
                                className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 font-medium outline-none focus:border-emerald-400"
                            />
                        </div>
                    </div>
                    
                    <div className="flex gap-3">
                        <button 
                            onClick={handleSaveKeys}
                            title="Connect to your Supabase project using these credentials"
                            className="flex-1 bg-slate-900 hover:bg-black text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
                        >
                            <Save size={18}/> Save & Connect
                        </button>
                        {supabase && (
                            <button 
                                onClick={handleClearKeys}
                                title="Disconnect from Supabase and remove stored keys"
                                className="px-4 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-xl transition-all"
                            >
                                <LogOut size={18}/>
                            </button>
                        )}
                    </div>
                    
                    {!supabase && (
                        <div className="mt-4 p-4 bg-amber-50 text-amber-700 text-xs font-bold rounded-xl border border-amber-100 flex items-start gap-2">
                             <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                             Disconnected. App data is only saved locally in browser storage.
                        </div>
                    )}
                </section>
            </div>

            {/* 2. Sync Actions */}
            <div className="flex flex-col gap-6">
                 {/* Health Data Sync */}
                 <section className="bg-white p-8 rounded-[40px] border border-stone-200 shadow-sm relative overflow-hidden">
                    <div className="relative z-10">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                                <Activity className="text-emerald-500" /> Health Pipeline
                            </h3>
                             <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 bg-stone-100 px-2 py-1 rounded-lg">
                                Read Only
                            </div>
                        </div>
                        <p className="text-sm text-slate-500 mb-6 font-medium leading-relaxed">
                            Your health data is automatically synced from Fitbit to Supabase by your cloud worker. 
                            Click below to pull the latest stats into this dashboard.
                        </p>

                        <button 
                            onClick={handleHealthCloudDownload}
                            disabled={!supabase || isLoading}
                            className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold py-4 rounded-xl transition-all flex items-center justify-center gap-3 disabled:opacity-50 border border-emerald-100 shadow-sm hover:shadow-md"
                        >
                            <RefreshCw size={20} className={isLoading ? "animate-spin" : ""} />
                            Sync Health from Cloud
                        </button>
                        <div className="mt-4 text-center">
                            <span className="text-xs font-bold text-slate-400">
                                Last Record: {data.body.length > 0 ? new Date(data.body[data.body.length-1].date).toLocaleDateString() : 'Never'}
                            </span>
                        </div>
                    </div>
                 </section>

                 {/* App Data Sync */}
                 <section className="bg-white p-8 rounded-[40px] border border-stone-200 shadow-sm">
                     <div className="flex items-center justify-between mb-4">
                        <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                            <Database className="text-blue-500" /> App State Sync
                        </h3>
                        {/* Auto-sync toggle */}
                        <button
                            onClick={toggleAutoSync}
                            disabled={!supabase}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-all ${
                                autoSyncEnabled && supabase
                                    ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                            } disabled:opacity-50`}
                        >
                            {autoSyncEnabled && supabase ? <Wifi size={16} /> : <WifiOff size={16} />}
                            Auto-Sync {autoSyncEnabled && supabase ? 'ON' : 'OFF'}
                        </button>
                     </div>
                    <p className="text-sm text-slate-500 mb-4 font-medium">
                        {autoSyncEnabled && supabase 
                            ? '✅ Changes auto-sync to cloud 2 seconds after you make them.'
                            : 'Syncs your manually entered Goals, Projects, and Workouts.'}
                    </p>
                     <div className="flex gap-3">
                        <button 
                            onClick={handleAppUpload}
                            disabled={!supabase || isLoading}
                            title="Push your local Goals/Workouts/Projects to the Cloud (Overwrites cloud)"
                            className="flex-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 border border-blue-100"
                        >
                           {isLoading ? <RefreshCw className="animate-spin" size={18}/> : <UploadCloud size={18}/>}
                           Push to Cloud
                        </button>
                         <button 
                            onClick={handleAppDownload}
                            disabled={!supabase || isLoading}
                            title="Overwrite your local data with Goals/Workouts/Projects from the Cloud"
                            className="flex-1 bg-stone-50 hover:bg-stone-100 text-slate-700 font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 border border-stone-200"
                        >
                           <DownloadCloud size={18}/>
                           Pull from Cloud
                        </button>
                    </div>
                </section>

                 <section className="bg-white p-6 rounded-[32px] border border-rose-100 shadow-sm flex items-center justify-between">
                     <div>
                         <h4 className="font-bold text-rose-700">Danger Zone</h4>
                         <p className="text-xs text-rose-500">Clear local cache.</p>
                     </div>
                     <button 
                        onClick={handleClearHealth} 
                        title="Permanently delete all health data from this browser"
                        className="p-3 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition-colors"
                    >
                         <Trash2 size={20} />
                     </button>
                 </section>
            </div>

        </div>

        {/* API Cost Tracker */}
        <div className="mt-8">
            <APICostTracker />
        </div>
    </div>
  );
};
