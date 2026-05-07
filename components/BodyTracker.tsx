
import React, { useState, useMemo, useEffect } from 'react';
import { BodyMetric, HealthLatest, HealthTimeseriesRow, DerivedDailyData } from '../types';
import { calculateDerivedData } from '../services/healthDerived';
import { getHealthData } from '../services/db';
import { Activity, Moon, Heart, RefreshCw, Footprints, Flame, Zap, Calendar, Weight, Info, Battery, TrendingUp, Target, Sunrise, CheckCircle2, X } from 'lucide-react';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Bar, Area, AreaChart, Line, ComposedChart
} from 'recharts';

interface BodyTrackerProps {
  metrics: BodyMetric[];
  setMetrics: React.Dispatch<React.SetStateAction<BodyMetric[]>>;
  healthDataVersion?: number;
}

type TimeRange = 'WEEK' | 'MONTH' | 'QUARTER' | 'ALL';
type ViewMode = 'SIMPLE' | 'ADVANCED';

interface MetricDetail {
  summary: string;
  whatItTracks: string;
  healthImplications: string;
  interpretation: string;
  howToUse: string;
}

const metricDefinitions: Record<string, MetricDetail> = {
  'Recovery': {
    summary: 'A 0-100 score indicating your body\'s readiness to perform.',
    whatItTracks: 'It synthesizes data from your Sleep, HRV (Heart Rate Variability), and Resting Heart Rate relative to your personal baseline.',
    healthImplications: 'High recovery scores suggest your body has adapted to previous stress and is ready for more. Low scores indicate a need for rest to prevent burnout or injury.',
    interpretation: '🟢 67-100% (High): Prime state. Go hard.\n🟡 34-66% (Moderate): Maintenance. Train normally but avoid max efforts.\n🔴 0-33% (Low): Under-recovered. Prioritize rest or active recovery.',
    howToUse: 'Let this score guide your daily training intensity. On high days, push hard. On low days, focus on active recovery, mobility, or light movement.'
  },
  'Sleep Debt': {
    summary: 'The cumulative hours of missed sleep over the last 7 days compared to a 7-hour target.',
    whatItTracks: 'It tracks the gap between the sleep you need and the sleep you actually got, rolling over a week.',
    healthImplications: 'Chronic sleep debt impairs cognitive function, insulin sensitivity, and immune system performance. It is a major stressor on the body.',
    interpretation: '🟢 < 2 hours: Well rested.\n🟡 2-5 hours: Moderate debt. Consider a 20min nap.\n🔴 > 5 hours: Severe debt. Performance will suffer. Prioritize sleep immediately.',
    howToUse: 'Aim to keep this number near zero. If it creeps up (e.g., > 5 hours), prioritize extra sleep or naps immediately to "pay back" the debt before adding high-stress training.'
  },
  'Stress Index': {
    summary: 'A 0-100 score estimating physiological stress levels.',
    whatItTracks: 'It looks at the inverse of your recovery markers—specifically high Resting Heart Rate and low HRV.',
    healthImplications: 'High physiological stress elevates cortisol, which breaks down muscle and stores fat. Chronic high stress leads to burnout.',
    interpretation: '🟢 0-30: Restorative state. Parasympathetic system dominant.\n🟡 30-60: Active / Engaged. Normal for a work day.\n🔴 60-100: Stressed / Fight-or-Flight. Sympathetic dominance. Needs cooling down.',
    howToUse: 'If this is high, identify the source (alcohol, late meals, work stress, overtraining) and implement cooling strategies immediately (meditation, early bed time).'
  },
  'Training Load': {
    summary: 'A cumulative score of cardiovascular strain derived from time spent in heart rate zones.',
    whatItTracks: 'It quantifies the physiological cost of your activities based on intensity (Heart Rate) and duration.',
    healthImplications: 'Consistent load is needed for fitness gains, but spikes in load (doing too much too soon) significantly increase injury risk.',
    interpretation: '📈 Optimal: Steady increase of ~10% week-over-week.\n⚠️ Risk: Spikes >30% compared to last week often lead to injury.',
    howToUse: 'Monitor the 7-day average. You want to see a gradual upward trend for fitness gains. If the daily load spikes well above your average while recovery is low, back off.'
  },
  'VO2 Max': {
    summary: 'Maximum volume of oxygen your body can utilize during intense exercise.',
    whatItTracks: 'It is the gold standard measure of aerobic endurance and cardiovascular fitness.',
    healthImplications: 'Higher VO2 Max is one of the strongest predictors of longevity and quality of life in later years. It reflects the efficiency of your lungs, heart, and muscles.',
    interpretation: 'Scores vary by age/gender. Roughly for 30s-40s:\n🟢 >50 (Men) / >45 (Women): Excellent\n🟡 35-50 (Men) / 30-45 (Women): Good to Average\n🔴 <35 (Men) / <30 (Women): Needs Improvement',
    howToUse: 'This metric changes slowly. Use it to track long-term fitness progress over months or years. Improvements come from consistent aerobic training and high-intensity intervals.'
  },
  'Energy': {
    summary: 'Total Daily Energy Expenditure (TDEE).',
    whatItTracks: 'The sum of your Basal Metabolic Rate (calories burned existing) + Active Calories (burned moving).',
    healthImplications: 'Understanding your output is critical for weight management. Eating significantly below your BMR can slow metabolism.',
    interpretation: '⚖️ Maintenance: Eat roughly this amount.\n📉 Weight Loss: Eat 300-500 kcal below this.\n📈 Gain: Eat 300-500 kcal above this.',
    howToUse: 'Use this to gauge how much you should eat. On high TDEE days, ensure you are replenishing glycogen stores with sufficient carbohydrates.'
  },
  'Distance': {
    summary: 'Total distance covered on foot (walking + running).',
    whatItTracks: 'The cumulative ground covered throughout the day.',
    healthImplications: 'Walking is the foundation of human movement. Low distances often correlate with sedentary lifestyle risks.',
    interpretation: '🟢 > 5km: Good baseline for general health.\n🟡 2-5km: Average sedentary office worker.\n🔴 < 2km: Highly sedentary.',
    howToUse: 'If you aren\'t an athlete, aim for 5km+ daily as a non-negotiable baseline for cardiovascular health.'
  },
  'Daily Steps': {
    summary: 'Count of steps taken in 24 hours.',
    whatItTracks: 'General activity volume.',
    healthImplications: 'Steps are a proxy for non-exercise activity thermogenesis (NEAT). High step counts protect against metabolic syndrome.',
    interpretation: '🟢 > 10,000: Active\n🟢 7,500-10,000: Somewhat Active\n🟡 5,000-7,500: Low Active\n🔴 < 5,000: Sedentary',
    howToUse: 'Try to get 8,000+ steps regardless of whether you went to the gym. It keeps the metabolic engine running.'
  },
  'Resting Heart Rate': {
    summary: 'Heart beats per minute while completely at rest.',
    whatItTracks: 'Cardiac efficiency and autonomic nervous system status.',
    healthImplications: 'Lower is generally better, indicating a strong heart stroke volume. Sudden increases indicate stress or illness.',
    interpretation: '🟢 40-60 bpm: Athletic / Excellent\n🟡 60-80 bpm: Normal / Average\n🔴 > 80 bpm: Elevated / Poor Fitness',
    howToUse: 'Watch for deviations. If your RHR spikes +5bpm over your baseline for a few days, you might be getting sick or overtraining.'
  },
  'HRV': {
    summary: 'Heart Rate Variability (rMSSD).',
    whatItTracks: 'The variation in time between heartbeats. A proxy for nervous system adaptability.',
    healthImplications: 'High HRV = Parasympathetic (Rest/Digest) dominance. Low HRV = Sympathetic (Fight/Flight) dominance.',
    interpretation: 'HIGHLY INDIVIDUAL. Compare ONLY to your baseline.\n🟢 Within baseline: Adapted.\n🔴 Significantly below baseline: Acute stress/fatigue.',
    howToUse: 'Do not compare your HRV to others. Focus entirely on the trend relative to your own 30-day average.'
  },
  'Weight': {
    summary: 'Total body mass.',
    whatItTracks: 'Sum of muscle, fat, bone, and water.',
    healthImplications: 'Maintaining a healthy weight reduces load on joints and risk of chronic disease.',
    interpretation: 'Fluctuations of 1-2kg per day are normal (water weight).\nFocus on the weekly average trend line, not daily spikes.',
    howToUse: 'Weigh yourself at the same time daily (morning, after toilet) for consistent data.'
  }
};

export const BodyTracker: React.FC<BodyTrackerProps> = ({ healthDataVersion }) => {
  const [latestData, setLatestData] = useState<HealthLatest | null>(null);
  const [timeseriesData, setTimeseriesData] = useState<HealthTimeseriesRow[]>([]);
  const [derivedData, setDerivedData] = useState<DerivedDailyData[]>([]);
  const [isDbLoading, setIsDbLoading] = useState(false);
  
  const [viewMode, setViewMode] = useState<ViewMode>('SIMPLE');
  const [timeRange, setTimeRange] = useState<TimeRange>('MONTH');
  
  const [selectedMetric, setSelectedMetric] = useState<string | null>(null);

  // Load from DB on every mount (component unmounts when navigating away)
  useEffect(() => {
    const loadData = async () => {
      setIsDbLoading(true);
      try {
        const data = await getHealthData();
        console.log('[BodyTracker] Loaded health data from IndexedDB:', data?.timeseries?.length, 'days');
        if (data) {
          setLatestData(data.latest);
          setTimeseriesData(data.timeseries);
        }
      } catch (e) {
        console.error("Failed to load health data from DB", e);
      } finally {
        setIsDbLoading(false);
      }
    };
    loadData();
  }, [healthDataVersion]); // Reload when healthDataVersion changes (signal from SettingsPage sync)

  // Process derived metrics whenever timeseries changes
  useEffect(() => {
    if (timeseriesData.length > 0) {
      const derived = calculateDerivedData(timeseriesData, latestData?.profile);
      setDerivedData(derived);
    }
  }, [timeseriesData, latestData]);

  // --- Latest Valid Data Logic ---
  const latestValidData = useMemo(() => {
    if (derivedData.length === 0) return null;
    
    // Scan backwards from today
    for (let i = derivedData.length - 1; i >= 0; i--) {
        const day = derivedData[i];
        if (day.recovery_score !== null) return day;
        if (i === derivedData.length - 1 && day.sleep_hours !== null) return day;
    }
    return derivedData[derivedData.length - 1];
  }, [derivedData]);

  // Combine raw and derived data for charts
  const chartData = useMemo(() => {
     if (!timeseriesData.length) return [];

     const derivedMap = new Map(derivedData.map(d => [d.date, d] as [string, DerivedDailyData]));

     let sliceCount = 30;
     if (timeRange === 'WEEK') sliceCount = 7;
     if (timeRange === 'MONTH') sliceCount = 30;
     if (timeRange === 'QUARTER') sliceCount = 90;
     if (timeRange === 'ALL') sliceCount = 0;

     const filteredRaw = sliceCount === 0 ? timeseriesData : timeseriesData.slice(-sliceCount);

     return filteredRaw.map(row => {
        const derived = derivedMap.get(row.date);
        const derivedObj = derived || {};
        return {
          ...row,
          ...(derivedObj as any),
          hours_asleep: row.sleep_minutes_asleep ? parseFloat((row.sleep_minutes_asleep / 60).toFixed(1)) : null,
          dateShort: new Date(row.date).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }),
        };
     });
  }, [timeseriesData, derivedData, timeRange]);


  // --- Helper Functions for Simple Mode ---

  const getQualitativeLevel = (type: 'recovery' | 'debt' | 'stress', value: number | null) => {
    if (value === null) return { label: 'Unknown', color: 'bg-stone-100 text-stone-500' };

    if (type === 'recovery') {
        if (value >= 80) return { label: 'High', color: 'bg-emerald-100 text-emerald-700' };
        if (value >= 50) return { label: 'Moderate', color: 'bg-amber-100 text-amber-700' };
        return { label: 'Low', color: 'bg-rose-100 text-rose-700' };
    }
    if (type === 'debt') {
        if (value < 4) return { label: 'Minimal', color: 'bg-emerald-100 text-emerald-700' };
        if (value < 6) return { label: 'Moderate', color: 'bg-amber-100 text-amber-700' };
        return { label: 'High', color: 'bg-rose-100 text-rose-700' };
    }
    if (type === 'stress') {
        if (value < 40) return { label: 'Low', color: 'bg-emerald-100 text-emerald-700' };
        if (value < 70) return { label: 'Elevated', color: 'bg-amber-100 text-amber-700' };
        return { label: 'High', color: 'bg-rose-100 text-rose-700' };
    }
    return { label: '--', color: 'bg-stone-100' };
  };

  const getInterpretation = (color: string) => {
      if (color === 'green') return "Your nervous system is primed for peak performance.";
      if (color === 'yellow') return "Your body is recovering well, but avoid max effort.";
      return "Your system is under stress. Prioritize rest to avoid burnout.";
  };

  const getDailySuggestions = (color: string) => {
      if (color === 'green') {
          return {
              title: "Train Hard",
              items: ["Heavy resistance training", "High intensity intervals (HIIT)", "Complex skill acquisition"]
          };
      }
      if (color === 'yellow') {
          return {
              title: "Train Light / Maintain",
              items: ["Zone 2 cardio (30-45 mins)", "Technical drills", "Mobility work"]
          };
      }
      return {
          title: "Rest & Restore",
          items: ["Walk or gentle Yoga", "Prioritize 8+ hours sleep", "Breathing exercises"]
      };
  };

  // --- Sub-Components ---

  const InfoButton = ({ metricKey, className = "" }: { metricKey: string, className?: string }) => (
    <button
        onClick={(e) => { e.stopPropagation(); setSelectedMetric(metricKey); }}
        className={`text-slate-300 hover:text-violet-500 transition-colors p-1.5 rounded-full hover:bg-violet-50 group z-10 ${className}`}
        aria-label={`Info about ${metricKey}`}
    >
        <Info size={18} strokeWidth={2.5} className="group-hover:scale-110 transition-transform" />
    </button>
  );

  const InfoModal = () => {
    if (!selectedMetric) return null;
    const info = metricDefinitions[selectedMetric];
    if (!info) return null;
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200" onClick={() => setSelectedMetric(null)}>
            <div className="bg-white rounded-3xl max-w-xl w-full max-h-[85vh] overflow-y-auto shadow-2xl p-6 md:p-8 relative animate-in zoom-in-95 duration-200 custom-scrollbar" onClick={e => e.stopPropagation()}>
                <button onClick={() => setSelectedMetric(null)} className="absolute right-4 top-4 p-2 bg-stone-100 hover:bg-stone-200 rounded-full text-slate-500 transition-colors"><X size={20} /></button>
                
                <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 bg-violet-100 text-violet-600 rounded-2xl">
                         <Info size={24} />
                    </div>
                    <h2 className="text-2xl font-black text-slate-800">{selectedMetric}</h2>
                </div>

                <div className="mb-6 p-5 bg-violet-50 rounded-2xl border border-violet-100 text-violet-900 font-bold text-lg leading-relaxed">
                    {info.summary}
                </div>

                {/* Interpretation Box */}
                <div className="mb-6 p-5 bg-amber-50 rounded-2xl border border-amber-100">
                    <h3 className="font-black text-amber-800 text-xs uppercase tracking-widest mb-3 flex items-center gap-2">
                        <Activity size={14}/> Interpretation (Good vs Bad)
                    </h3>
                    <div className="text-amber-900 text-sm whitespace-pre-line leading-relaxed font-medium">
                        {info.interpretation}
                    </div>
                </div>

                <div className="space-y-6 text-sm text-slate-600">
                    <div>
                        <h3 className="font-black text-slate-400 uppercase tracking-widest text-xs mb-2">What It Tracks</h3>
                        <p className="leading-relaxed">{info.whatItTracks}</p>
                    </div>
                     <div>
                        <h3 className="font-black text-slate-400 uppercase tracking-widest text-xs mb-2">Health Implications</h3>
                        <p className="leading-relaxed">{info.healthImplications}</p>
                    </div>
                    <div>
                        <h3 className="font-black text-slate-400 uppercase tracking-widest text-xs mb-2">How To Use</h3>
                        <p className="leading-relaxed">{info.howToUse}</p>
                    </div>
                </div>
            </div>
        </div>
    );
  };

  // --- Views ---

  const SimpleView = () => {
    if (!latestValidData) return (
      <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center h-64 bg-white rounded-[40px] border border-stone-200">
          <Activity size={48} className="mb-4 text-slate-300"/>
          <p className="font-bold text-lg mb-2">No Health Data Found</p>
          <p className="text-sm">Go to Settings to sync your Fitbit data.</p>
      </div>
    );
    
    // Check if building
    if (latestValidData.baseline_status === 'building') {
        return (
            <div className="flex flex-col gap-6 max-w-2xl mx-auto">
                 <div className="bg-white rounded-[40px] p-10 border border-stone-200 text-center shadow-sm">
                    <RefreshCw size={48} className="mx-auto text-emerald-500 mb-6 animate-spin-slow" />
                    <h2 className="text-3xl font-black text-slate-800 mb-4">Calibrating System</h2>
                    <p className="text-slate-500 text-lg leading-relaxed mb-6">
                        We are learning your body's baseline. Please continue wearing your device while sleeping.
                    </p>
                    <div className="inline-block px-4 py-2 bg-stone-100 rounded-full text-stone-600 font-bold">
                        {latestValidData.baseline_days_used} / 7 Days Collected
                    </div>
                 </div>
            </div>
        );
    }

    const { label, color, reasons } = latestValidData.readiness || { label: 'Unknown', color: 'green', reasons: [] };
    const suggestions = getDailySuggestions(color);
    
    const recQ = getQualitativeLevel('recovery', latestValidData.recovery_score);
    const debtQ = getQualitativeLevel('debt', latestValidData.sleep_debt_7d);
    const stressQ = getQualitativeLevel('stress', latestValidData.stress_score);

    const bgColors = {
        green: 'bg-emerald-500',
        yellow: 'bg-amber-400',
        red: 'bg-rose-500'
    };
    const heroBg = bgColors[color as keyof typeof bgColors];

    return (
        <div className="flex flex-col gap-8 max-w-5xl mx-auto animate-in fade-in duration-500">
            {/* 1. Today Summary Hero */}
            <div className={`${heroBg} p-8 md:p-12 rounded-[48px] shadow-xl text-white relative overflow-hidden transition-all hover:scale-[1.01]`}>
                 <div className="relative z-10">
                     <div className="flex items-center gap-2 opacity-80 mb-3 font-bold uppercase tracking-widest text-sm">
                        <Activity size={18}/> Today's Status
                     </div>
                     <h2 className="text-5xl md:text-7xl font-black mb-6 tracking-tight leading-none">{label}</h2>
                     <p className="text-xl md:text-2xl font-medium leading-relaxed opacity-95 mb-8 max-w-2xl">
                         {getInterpretation(color)}
                     </p>

                     {/* Why Tags */}
                     {reasons.length > 0 && (
                         <div className="flex flex-wrap gap-2">
                             {reasons.map(r => (
                                 <div key={r} className="bg-white/20 backdrop-blur-md px-4 py-2.5 rounded-2xl text-sm font-bold border border-white/10">
                                     {r}
                                 </div>
                             ))}
                         </div>
                     )}
                 </div>
                 {/* Decorative Icon */}
                 <div className="absolute -bottom-12 -right-12 opacity-10 transform rotate-12">
                     <Target size={350} />
                 </div>
            </div>

            {/* 2. Qualitative Metrics Grid (Large & Spacious) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Recovery Card */}
                <div 
                    onClick={() => setSelectedMetric('Recovery')}
                    className="bg-white p-8 rounded-[40px] border border-stone-200 shadow-sm flex flex-col justify-between group cursor-pointer transition-all hover:border-violet-300 hover:shadow-lg relative overflow-hidden"
                >
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-stone-50 rounded-2xl text-slate-500"><Battery size={24}/></div>
                            <span className="font-bold text-lg text-slate-700">Recovery</span>
                        </div>
                        <InfoButton metricKey="Recovery" />
                    </div>
                    
                    <div className="flex items-baseline gap-2 mb-3 relative z-10">
                        <span className="text-5xl font-black text-slate-800 tracking-tight">
                            {latestValidData.recovery_score ?? '--'}
                        </span>
                        <span className="text-lg font-bold text-slate-400">/ 100</span>
                    </div>

                    <div className="relative z-10">
                        <span className={`inline-block px-4 py-1.5 rounded-xl text-sm font-black uppercase tracking-widest ${recQ.color}`}>
                            {recQ.label}
                        </span>
                    </div>
                </div>

                {/* Sleep Debt Card */}
                <div 
                    onClick={() => setSelectedMetric('Sleep Debt')}
                    className="bg-white p-8 rounded-[40px] border border-stone-200 shadow-sm flex flex-col justify-between group cursor-pointer transition-all hover:border-violet-300 hover:shadow-lg relative overflow-hidden"
                >
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <div className="flex items-center gap-3">
                             <div className="p-3 bg-stone-50 rounded-2xl text-slate-500"><Moon size={24}/></div>
                             <span className="font-bold text-lg text-slate-700">Sleep Debt</span>
                        </div>
                        <InfoButton metricKey="Sleep Debt" />
                    </div>

                    <div className="flex items-baseline gap-2 mb-3 relative z-10">
                        <span className="text-5xl font-black text-slate-800 tracking-tight">
                            {latestValidData.sleep_debt_7d !== null ? latestValidData.sleep_debt_7d.toFixed(1) : '--'}
                        </span>
                        <span className="text-lg font-bold text-slate-400">hrs</span>
                    </div>

                    <div className="relative z-10">
                        <span className={`inline-block px-4 py-1.5 rounded-xl text-sm font-black uppercase tracking-widest ${debtQ.color}`}>
                            {debtQ.label}
                        </span>
                    </div>
                </div>

                {/* Stress Card */}
                <div 
                    onClick={() => setSelectedMetric('Stress Index')}
                    className="bg-white p-8 rounded-[40px] border border-stone-200 shadow-sm flex flex-col justify-between group cursor-pointer transition-all hover:border-violet-300 hover:shadow-lg relative overflow-hidden"
                >
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <div className="flex items-center gap-3">
                             <div className="p-3 bg-stone-50 rounded-2xl text-slate-500"><Zap size={24}/></div>
                             <span className="font-bold text-lg text-slate-700">Stress</span>
                        </div>
                        <InfoButton metricKey="Stress Index" />
                    </div>

                    <div className="flex items-baseline gap-2 mb-3 relative z-10">
                        <span className="text-5xl font-black text-slate-800 tracking-tight">
                            {latestValidData.stress_score ?? '--'}
                        </span>
                        <span className="text-lg font-bold text-slate-400">/ 100</span>
                    </div>

                    <div className="relative z-10">
                        <span className={`inline-block px-4 py-1.5 rounded-xl text-sm font-black uppercase tracking-widest ${stressQ.color}`}>
                            {stressQ.label}
                        </span>
                    </div>
                </div>
            </div>

            {/* 3. Action Plan */}
            <div className="bg-white p-10 rounded-[48px] border border-stone-200 shadow-sm">
                <h3 className="text-2xl font-black text-slate-800 mb-8 flex items-center gap-3">
                    <Sunrise size={28} className="text-amber-500" />
                    Suggested Focus
                </h3>
                <div className="p-8 bg-stone-50 rounded-[32px] border border-stone-100">
                    <h4 className="text-xl font-bold text-slate-900 mb-6">{suggestions.title}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {suggestions.items.map((item, i) => (
                            <div key={i} className="flex items-center gap-4 bg-white p-4 rounded-2xl border border-stone-100 shadow-sm">
                                <CheckCircle2 size={24} className="text-emerald-500 shrink-0" />
                                <span className="font-bold text-slate-700">{item}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
  };

  const AdvancedView = () => {
    // Filter chart data to only include days with actual data
    const chartDataFiltered = chartData.filter(d => d.sleep_hours !== null || d.steps !== null || d.resting_hr !== null);

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
          return (
            <div className="bg-white/95 backdrop-blur-sm border border-stone-200 p-2 md:p-3 rounded-xl shadow-xl text-[10px] md:text-xs text-slate-700 z-50">
              <p className="font-bold mb-1 text-slate-900 border-b border-stone-100 pb-1">{label}</p>
              {payload.map((entry: any, index: number) => (
                <div key={index} className="flex items-center gap-2 mb-0.5">
                   <span className="text-slate-500 font-medium">{entry.name}:</span>
                   <span className="font-bold text-slate-700">
                     {typeof entry.value === 'number' ? Math.round(entry.value * 10) / 10 : entry.value}
                   </span>
                </div>
              ))}
            </div>
          );
        }
        return null;
    };

    return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 animate-in fade-in duration-500">
             {/* 1. Metric Cards with Numbers */}
             <MetricCard 
                icon={Battery} label="Recovery" unit="/ 100"
                value={latestValidData?.baseline_status === 'building' ? '...' : (latestValidData?.recovery_score ?? '--')}
                trend={latestValidData?.baseline_status === 'building' ? `Building (${latestValidData.baseline_days_used}/7)` : null}
                colorClass={(latestValidData?.recovery_score || 0) >= 80 ? 'bg-emerald-100 text-emerald-600' : (latestValidData?.recovery_score || 0) >= 60 ? 'bg-amber-100 text-amber-600' : 'bg-rose-100 text-rose-600'}
                bgClass="bg-white" 
                onClick={() => setSelectedMetric("Recovery")}
            />
            
            <MetricCard 
                icon={Moon} label="Sleep Debt" unit="Hrs"
                value={latestValidData?.sleep_debt_7d ? latestValidData.sleep_debt_7d.toFixed(1) : '0.0'}
                colorClass={(latestValidData?.sleep_debt_7d || 0) < 4 ? 'bg-emerald-100 text-emerald-600' : (latestValidData?.sleep_debt_7d || 0) < 6 ? 'bg-amber-100 text-amber-600' : 'bg-rose-100 text-rose-600'}
                bgClass="bg-white" 
                onClick={() => setSelectedMetric("Sleep Debt")}
            />

            <MetricCard 
                icon={Zap} label="Stress Index" unit="/ 100"
                value={latestValidData?.stress_score ?? '--'}
                colorClass="bg-purple-100 text-purple-600" bgClass="bg-white" 
                onClick={() => setSelectedMetric("Stress Index")}
            />

            <MetricCard 
                icon={TrendingUp} label="Training Load" unit="Strain"
                value={latestValidData?.training_load_daily ?? '--'}
                trend={`7d Avg: ${latestValidData?.training_load_7d ? Math.round(latestValidData.training_load_7d/7) : '--'}`}
                colorClass="bg-blue-100 text-blue-600" bgClass="bg-white" 
                onClick={() => setSelectedMetric("Training Load")}
            />
            <MetricCard 
                icon={Flame} label="Energy (TDEE)" unit="kcal"
                value={latestValidData?.tdee_kcal ?? '--'}
                trend={`Active: ${latestValidData?.active_kcal ?? '--'}`}
                colorClass="bg-orange-100 text-orange-600" bgClass="bg-white" 
                onClick={() => setSelectedMetric("Energy")}
            />
            <MetricCard 
                icon={Footprints} label="Distance" unit="km"
                value={latestValidData?.distance_km ?? '--'}
                colorClass="bg-teal-100 text-teal-600" bgClass="bg-white" 
                onClick={() => setSelectedMetric("Distance")}
            />
            <MetricCard 
                icon={Activity} label="Daily Steps" unit=""
                value={timeseriesData.find(d => d.date === latestValidData?.date)?.steps ?? '--'}
                colorClass="bg-slate-100 text-slate-600" bgClass="bg-white" 
                onClick={() => setSelectedMetric("Daily Steps")}
            />
             <MetricCard 
                icon={Heart} label="RHR" unit="bpm" 
                value={timeseriesData.find(d=>d.date===latestValidData?.date)?.resting_hr ?? '--'} 
                colorClass="bg-rose-100 text-rose-600" bgClass="bg-white" 
                onClick={() => setSelectedMetric("Resting Heart Rate")}
             />
             <MetricCard 
                icon={Activity} label="HRV" unit="ms" 
                value={timeseriesData.find(d=>d.date===latestValidData?.date)?.hrv_rmssd ?? '--'} 
                colorClass="bg-emerald-100 text-emerald-600" bgClass="bg-white" 
                onClick={() => setSelectedMetric("HRV")}
             />
              <MetricCard 
                icon={Calendar} label="VO2 Max" unit="" 
                value={timeseriesData.find(d=>d.date===latestValidData?.date)?.vo2max ?? '--'} 
                colorClass="bg-violet-100 text-violet-600" bgClass="bg-white" 
                onClick={() => setSelectedMetric("VO2 Max")}
             />
             <MetricCard 
                icon={Weight} label="Weight" unit="kg" 
                value={timeseriesData.find(d=>d.date===latestValidData?.date)?.weight ?? '--'} 
                colorClass="bg-slate-100 text-slate-600" bgClass="bg-white" 
                onClick={() => setSelectedMetric("Weight")}
             />

             {/* Charts - 2x2 Grid */}
            <div className="col-span-full grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8 mt-4">
                 {/* Sleep Chart */}
                 <div className="bg-white p-4 md:p-8 rounded-[32px] border border-stone-200 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-2">
                             <h3 className="text-lg font-black text-slate-800 flex items-center gap-2"><Moon size={20} className="text-indigo-500" /> Sleep Duration</h3>
                             <InfoButton metricKey="Sleep Debt" />
                        </div>
                        <div className="flex gap-1">
                            {['WEEK', 'MONTH', 'QUARTER'].map((r: any) => (
                                <button key={r} onClick={() => setTimeRange(r)} className={`px-3 py-1 text-[10px] font-bold rounded-lg ${timeRange === r ? 'bg-slate-900 text-white' : 'bg-stone-100 text-slate-400'}`}>{r}</button>
                            ))}
                        </div>
                    </div>
                    <div className="h-64 w-full">
                         <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={chartDataFiltered}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="dateShort" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} dy={10} minTickGap={30} />
                            <YAxis domain={[0, 10]} axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} width={30} unit="h" />
                            <Tooltip content={<CustomTooltip />} />
                            <Bar dataKey="sleep_hours" fill="#6366f1" radius={[4, 4, 0, 0]} name="Sleep (hrs)" />
                            <Line type="monotone" dataKey={() => 7} stroke="#10b981" strokeWidth={2} strokeDasharray="5 5" dot={false} name="Target (7h)" />
                        </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex items-center gap-4 mt-4 text-xs text-slate-500">
                        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-indigo-500" /> Sleep Duration</div>
                        <div className="flex items-center gap-2"><div className="w-6 h-0.5 bg-emerald-500" style={{borderStyle: 'dashed'}} /> 7hr Target</div>
                    </div>
                </div>

                {/* Steps Chart */}
                <div className="bg-white p-4 md:p-8 rounded-[32px] border border-stone-200 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-2">
                             <h3 className="text-lg font-black text-slate-800 flex items-center gap-2"><Footprints size={20} className="text-emerald-500" /> Daily Steps</h3>
                             <InfoButton metricKey="Daily Steps" />
                        </div>
                    </div>
                    <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={chartDataFiltered}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="dateShort" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} dy={10} minTickGap={20} />
                            <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} width={45} tickFormatter={(v) => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
                            <Tooltip content={<CustomTooltip />} />
                            <Bar dataKey="steps" fill="#10b981" radius={[4, 4, 0, 0]} name="Steps" />
                            <Line type="monotone" dataKey={() => 10000} stroke="#059669" strokeWidth={2} strokeDasharray="5 5" dot={false} name="10k Goal" />
                        </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex items-center gap-4 mt-4 text-xs text-slate-500">
                        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-emerald-500" /> Daily Steps</div>
                        <div className="flex items-center gap-2"><div className="w-6 h-0.5 bg-emerald-700" style={{borderStyle: 'dashed'}} /> 10k Goal</div>
                    </div>
                </div>

                {/* Resting Heart Rate Chart */}
                <div className="bg-white p-4 md:p-8 rounded-[32px] border border-stone-200 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-2">
                            <h3 className="text-lg font-black text-slate-800 flex items-center gap-2"><Heart size={20} className="text-rose-500" /> Resting Heart Rate</h3>
                            <InfoButton metricKey="Resting Heart Rate" />
                        </div>
                    </div>
                    <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartDataFiltered}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="dateShort" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} dy={10} minTickGap={20} />
                            <YAxis domain={['dataMin - 5', 'dataMax + 5']} axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} width={35} unit=" bpm" />
                            <Tooltip content={<CustomTooltip />} />
                            <Area type="monotone" dataKey="resting_hr" stroke="#f43f5e" fill="#fecdd3" strokeWidth={2} name="Resting HR" />
                        </AreaChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex items-center gap-4 mt-4 text-xs text-slate-500">
                        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-rose-500" /> Resting HR (bpm)</div>
                        <span className="text-slate-400">Lower is better • Watch for sudden spikes</span>
                    </div>
                </div>

                {/* Calories Burned (TDEE) Chart */}
                <div className="bg-white p-4 md:p-8 rounded-[32px] border border-stone-200 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-2">
                            <h3 className="text-lg font-black text-slate-800 flex items-center gap-2"><Flame size={20} className="text-orange-500" /> Calories Burned</h3>
                            <InfoButton metricKey="Energy" />
                        </div>
                    </div>
                    <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={chartDataFiltered}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="dateShort" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} dy={10} minTickGap={20} />
                            <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} width={45} tickFormatter={(v) => v >= 1000 ? `${(v/1000).toFixed(1)}k` : v} />
                            <Tooltip content={<CustomTooltip />} />
                            <Bar dataKey="bmr_kcal" stackId="energy" fill="#fed7aa" name="BMR (Rest)" radius={[0, 0, 0, 0]} />
                            <Bar dataKey="active_kcal" stackId="energy" fill="#f97316" name="Active" radius={[4, 4, 0, 0]} />
                        </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex items-center gap-4 mt-4 text-xs text-slate-500">
                        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-orange-200" /> BMR (at rest)</div>
                        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-orange-500" /> Active calories</div>
                        <span className="text-slate-400">Total = TDEE</span>
                    </div>
                </div>

            </div>
        </div>
    );
  };

  // --- Loading / Settings View ---
  
  if (isDbLoading) {
      return (
          <div className="flex items-center justify-center min-h-full">
              <div className="animate-spin text-emerald-500">
                  <RefreshCw size={32} />
              </div>
          </div>
      );
  }

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 md:gap-8 bg-[#FFF8F0] min-h-full">
      <InfoModal />
      
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-black flex items-center gap-3 text-slate-800">
            <Activity className="text-emerald-500" size={28} />
            Health Pulse
          </h2>
          <div className="flex items-center gap-3 mt-1 text-xs font-bold text-slate-400">
             {latestValidData ? (
                 <span className="flex items-center gap-1.5"><Calendar size={12}/> {new Date(latestValidData.date).toLocaleDateString()}</span>
             ) : 'No Data'}
             {timeseriesData.length > 0 && (
                 <span className="text-slate-300">• {timeseriesData.length} days</span>
             )}
          </div>
        </div>

        {/* View Toggle */}
        <div className="flex bg-white p-1 rounded-2xl border border-stone-200 shadow-sm">
            <button 
                onClick={() => setViewMode('SIMPLE')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${viewMode === 'SIMPLE' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
            >
                Simple
            </button>
            <button 
                onClick={() => setViewMode('ADVANCED')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${viewMode === 'ADVANCED' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
            >
                Advanced
            </button>
        </div>
      </div>

      {/* View Rendering */}
      {viewMode === 'SIMPLE' ? <SimpleView /> : <AdvancedView />}
      
    </div>
  );
};

// Simple reusable card component
const MetricCard = ({ icon: Icon, label, value, unit, colorClass, bgClass, trend, onClick }: any) => {
    return (
        <div 
            onClick={onClick}
            className={`p-5 rounded-3xl border border-stone-200 shadow-sm transition-all hover:shadow-md ${bgClass} relative group cursor-pointer`}
        >
            <div className="flex items-center justify-between mb-2">
                <div className={`p-2 rounded-xl ${colorClass}`}><Icon size={20} /></div>
                {onClick && (
                     <button className="text-slate-300 hover:text-violet-500 transition-colors">
                        <Info size={16} />
                     </button>
                )}
            </div>
            <div className="flex items-center gap-2">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</span>
            </div>
            <div className="flex items-baseline gap-1 mt-1">
                <span className="text-3xl font-black text-slate-800 tracking-tight">{value}</span>
                <span className="text-xs font-bold text-slate-400">{unit}</span>
            </div>
            {trend && <div className="mt-2 text-[10px] font-bold text-slate-400 bg-slate-50 inline-block px-2 py-1 rounded-lg">{trend}</div>}
        </div>
    );
}
