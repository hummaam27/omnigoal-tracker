import { createClient } from '@supabase/supabase-js';
import { AppData, HealthLatest, HealthTimeseriesRow } from '../types';

// Helper to safely access environment variables in various environments without crashing
const getEnv = (key: string) => {
  let val = '';
  
  // 1. Try import.meta.env (Standard Vite)
  try {
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env) {
      // @ts-ignore
      val = import.meta.env[key];
    }
  } catch (e) {
    // Ignore errors accessing import.meta
  }
  
  if (val) return val;

  // 2. Try process.env (Fallback/Polyfill)
  try {
    if (typeof process !== 'undefined' && process.env) {
      val = process.env[key] || '';
    }
  } catch (e) {
    // Ignore errors accessing process
  }

  return val;
};

// 1. Try Environment Variables
const envUrl = getEnv('VITE_SUPABASE_URL');
const envKey = getEnv('VITE_SUPABASE_KEY');

// Export for Settings page to use as defaults
export const getEnvSupabaseUrl = () => envUrl;
export const getEnvSupabaseKey = () => envKey;

// 2. Try Manual Overrides from LocalStorage (Fallback for tricky dev environments)
const manualUrl = typeof window !== 'undefined' ? localStorage.getItem('MANUAL_SUPABASE_URL') : null;
const manualKey = typeof window !== 'undefined' ? localStorage.getItem('MANUAL_SUPABASE_KEY') : null;

// Prioritize Manual if it exists (allows user to fix broken envs), otherwise use Env
const supabaseUrl = manualUrl || envUrl;
const supabaseAnonKey = manualKey || envKey;

if (!supabaseUrl || !supabaseAnonKey) {
  console.log("Supabase Keys missing from .env. Waiting for manual input...");
} else {
  console.log("✅ Supabase Client Initialized via " + (manualUrl ? "Manual Override" : "Environment Variables"));
}

export const supabase = (supabaseUrl && supabaseAnonKey) 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : null;

// Helper to save keys manually from the UI
export const saveManualKeys = (url: string, key: string) => {
    localStorage.setItem('MANUAL_SUPABASE_URL', url.trim());
    localStorage.setItem('MANUAL_SUPABASE_KEY', key.trim());
    window.location.reload(); // Reload to initialize client
};

export const clearManualKeys = () => {
    localStorage.removeItem('MANUAL_SUPABASE_URL');
    localStorage.removeItem('MANUAL_SUPABASE_KEY');
    window.location.reload();
};

/**
 * Uploads the ENTIRE application state to Supabase.
 */
export const uploadFullState = async (data: AppData) => {
    if (!supabase) throw new Error("Supabase credentials missing.");

    const timestamp = new Date().toISOString();

    const { error: stateError } = await supabase
        .from('app_state')
        .upsert({ 
            id: 'current', 
            learning: data.learning,
            projects: data.projects,
            workout: data.workout,
            code_master: data.codeMaster,
            updated_at: timestamp
        });

    if (stateError) throw stateError;
    return true;
};

/**
 * Uploads specific Health Data
 */
export const uploadHealthData = async (latest: HealthLatest, timeseries: HealthTimeseriesRow[]) => {
    if (!supabase) throw new Error("Supabase credentials missing.");

    const { error: latestError } = await supabase
        .from('health_latest')
        .upsert({ 
            id: 'current', 
            data: latest,
            updated_at: new Date().toISOString()
        });

    if (latestError) throw latestError;

    const rows = timeseries.map(row => ({
        date: row.date,
        metrics: row,
        updated_at: new Date().toISOString()
    }));

    const { error: tsError } = await supabase
        .from('health_timeseries')
        .upsert(rows, { onConflict: 'date' });

    if (tsError) throw tsError;
    return true;
};

export const fetchCloudHealthData = async (): Promise<{ latest: HealthLatest | null, timeseries: HealthTimeseriesRow[] }> => {
    if (!supabase) throw new Error("Supabase credentials missing.");

    const { data: latestData, error: lError } = await supabase
        .from('health_latest')
        .select('data')
        .eq('id', 'current')
        .single();
    
    if (lError && lError.code !== 'PGRST116') console.error("Cloud Fetch Error (Latest):", lError);

    const { data: tsData, error: tError } = await supabase
        .from('health_timeseries')
        .select('date, metrics')
        .order('date', { ascending: true })
        .limit(365);

    if (tError) console.error("Cloud Fetch Error (TS):", tError);
    
    console.log('[Supabase] Fetched timeseries:', tsData?.length, 'rows, last date:', tsData?.[tsData.length - 1]?.date);

    return {
        latest: latestData?.data || null,
        timeseries: tsData?.map((r: any) => r.metrics) || []
    };
};

export const fetchFullState = async (): Promise<AppData | null> => {
    if (!supabase) return null;

    const { data: appState, error: stateError } = await supabase
        .from('app_state')
        .select('learning, projects, workout, code_master')
        .eq('id', 'current')
        .single();

    if (stateError) {
        console.error("Error fetching app state:", stateError);
        return null;
    }

    const { timeseries } = await fetchCloudHealthData();
    
    const bodyMetrics = timeseries.map((row, index) => ({
        id: `cloud-${index}`,
        date: row.date,
        weight: row.weight || undefined,
        sleepHours: row.sleep_minutes_asleep ? parseFloat((row.sleep_minutes_asleep/60).toFixed(1)) : undefined,
    }));

    return {
        learning: appState.learning || [],
        projects: appState.projects || [],
        workout: appState.workout || null,
        codeMaster: appState.code_master || null,
        body: bodyMetrics
    };
};