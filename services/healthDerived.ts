
import { HealthTimeseriesRow, DerivedDailyData, UserProfile } from '../types';
import { calculateDistance, calculateBMR, calculateActiveCalories, calculateTDEE } from './energyDerived';

/**
 * Calculates derived metrics like Recovery Score, Sleep Debt, and Training Load
 * based on raw health timeseries data.
 */
export const calculateDerivedData = (rawData: HealthTimeseriesRow[], profile?: UserProfile): DerivedDailyData[] => {
  // 1. Sort data ascending by date to ensure rolling windows work correctly
  const sortedData = [...rawData].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  
  const derived: DerivedDailyData[] = [];
  const TARGET_SLEEP_HOURS = 7.0;
  
  let lastKnownWeight: number | null = profile?.weight_kg || 75;

  sortedData.forEach((today, index) => {
    const missing_signals: string[] = [];

    // Update last known weight
    if (today.weight) {
      lastKnownWeight = today.weight;
    }

    // --- Check Missing Signals ---
    if (!today.sleep_minutes_asleep) missing_signals.push('sleep');
    if (!today.resting_hr) missing_signals.push('rhr');
    if (!today.hrv_rmssd) missing_signals.push('hrv');
    if (!today.vo2max) missing_signals.push('vo2');

    // --- Energy & Distance ---
    const dist = calculateDistance(today.steps, profile);
    const bmr = calculateBMR(today.weight, lastKnownWeight, profile);
    const activeKcal = calculateActiveCalories(today, today.weight || lastKnownWeight || 75);
    const tdee = calculateTDEE(bmr, activeKcal);


    // --- A. Sleep Duration & Debt (Always calculate if sleep exists) ---
    let sleep_hours: number | null = null;
    let sleep_debt_daily: number | null = null;
    
    if (today.sleep_minutes_asleep) {
      sleep_hours = today.sleep_minutes_asleep / 60;
      sleep_debt_daily = Math.max(0, TARGET_SLEEP_HOURS - sleep_hours);
    }

    // Sleep Debt 7d Rolling (Needs at least 4 valid days in last 7)
    let sleep_debt_7d: number | null = null;
    const last7DaysWindow = getWindow(sortedData, index, 7);
    const validSleepDays = last7DaysWindow.filter(d => d.sleep_minutes_asleep > 0);
    
    if (validSleepDays.length >= 4) {
       const totalDebt = validSleepDays.reduce((acc, d) => {
         const dailyHours = d.sleep_minutes_asleep / 60;
         return acc + Math.max(0, TARGET_SLEEP_HOURS - dailyHours);
       }, 0);
       sleep_debt_7d = totalDebt; 
    }

    // --- B. Training Load (Strain) (Always calculate if HR zones exist) ---
    // (Fat * 1) + (Cardio * 2) + (Peak * 3)
    let training_load_daily: number | null = null;
    if (today.resting_hr && today.resting_hr > 0) {
       const fat = today.hr_zone_fat_burn_minutes || 0;
       const cardio = today.hr_zone_cardio_minutes || 0;
       const peak = today.hr_zone_peak_minutes || 0;
       training_load_daily = (fat * 1) + (cardio * 2) + (peak * 3);
    }

    let training_load_7d: number | null = null;
    const validLoadDays = last7DaysWindow.filter(d => d.resting_hr > 0); 
    
    if (validLoadDays.length >= 1) {
        const sumLoad = validLoadDays.reduce((acc, d) => {
             const load = ((d.hr_zone_fat_burn_minutes||0)*1 + (d.hr_zone_cardio_minutes||0)*2 + (d.hr_zone_peak_minutes||0)*3);
             return acc + load;
        }, 0);
        training_load_7d = sumLoad;
    }

    // --- C. Recovery Score (Baseline Dependent) ---
    
    let recovery_score: number | null = null;
    let stress_score: number | null = null;
    let baseline_status: 'ok' | 'building' = 'building';
    let baseline_days_used = 0;
    let metrics_z = { hrv: null as number|null, rhr: null as number|null, sleep: null as number|null };

    const maxLookback = 30; // Look at last 30 days to find our baseline set
    const recentHistory = getWindow(sortedData, index, maxLookback, 1); // Exclude today
    const validHistory = recentHistory.filter(d => d.hrv_rmssd && d.resting_hr && d.sleep_minutes_asleep);
    const validCount = validHistory.length;
    
    let baselineSet: HealthTimeseriesRow[] = [];

    // Fallback Logic: 28 -> 14 -> 7
    if (validCount >= 28) {
        baseline_status = 'ok';
        baselineSet = validHistory.slice(-28);
        baseline_days_used = 28;
    } else if (validCount >= 14) {
        baseline_status = 'ok';
        baselineSet = validHistory.slice(-14);
        baseline_days_used = validCount; 
    } else if (validCount >= 7) {
        baseline_status = 'ok';
        baselineSet = validHistory.slice(-7);
        baseline_days_used = validCount;
    } else {
        baseline_status = 'building';
        baseline_days_used = validCount;
    }

    // Only compute Z-scores if we have a baseline AND today has critical signals
    if (baseline_status === 'ok' && today.hrv_rmssd && today.resting_hr && today.sleep_minutes_asleep) {
        // 1. Calculate Baselines
        const hrvStats = getStats(baselineSet.map(d => d.hrv_rmssd));
        const rhrStats = getStats(baselineSet.map(d => d.resting_hr));
        const sleepStats = getStats(baselineSet.map(d => d.sleep_minutes_asleep));

        if (hrvStats && rhrStats && sleepStats) {
            // 2. Calculate Z-Scores
            const hrv_z = clampZ((today.hrv_rmssd - hrvStats.mean) / (hrvStats.std || 1));
            const rhr_z = clampZ((rhrStats.mean - today.resting_hr) / (rhrStats.std || 1)); // Inverted: lower RHR is better
            const sleep_z = clampZ((today.sleep_minutes_asleep - sleepStats.mean) / (sleepStats.std || 1));

            metrics_z = { hrv: hrv_z, rhr: rhr_z, sleep: sleep_z };

            // 3. Weighted Sum for Recovery
            // Weights: 45% HRV, 35% RHR, 20% Sleep
            const score_raw = (0.45 * hrv_z) + (0.35 * rhr_z) + (0.20 * sleep_z);
            
            // Map [-2, 2] to [0, 100]
            recovery_score = Math.round(((score_raw + 2) / 4) * 100);
            recovery_score = Math.max(0, Math.min(100, recovery_score));

            // 4. Stress Index
            const stress_raw = (0.6 * (-hrv_z)) + (0.4 * (-rhr_z));
            stress_score = Math.round(((stress_raw + 2) / 4) * 100);
            stress_score = Math.max(0, Math.min(100, stress_score));
        }
    }

    // Recovery 7d Avg (Rolling)
    let recovery_7d_avg: number | null = null;
    const last7derived = derived.slice(Math.max(0, derived.length - 7));
    const validRecoveries = last7derived.map(d => d.recovery_score).filter(s => s !== null) as number[];
    if (validRecoveries.length > 0) {
        recovery_7d_avg = Math.round(validRecoveries.reduce((a, b) => a + b, 0) / validRecoveries.length);
    }

    // --- D. Readiness Recommendation ---
    let readiness = null;
    
    // We calculate readiness if we have a recovery score OR if we are building but have data today
    if (recovery_score !== null) {
        let label = "Rest / Recovery";
        let color: 'green' | 'yellow' | 'red' = 'red';
        const reasons: string[] = [];

        // Logic
        if (recovery_score >= 80 && (sleep_debt_7d || 0) < 4) {
            label = "Train (Hard)";
            color = 'green';
        } else if (recovery_score >= 60 && (sleep_debt_7d || 0) < 6) {
            label = "Train (Moderate)";
            color = 'yellow';
        } else {
            label = "Rest / Recovery";
            color = 'red';
        }

        const prevLoadSum = training_load_7d || 0; 
        const prevLoadAvg = prevLoadSum / 7;
        
        if (training_load_daily !== null && training_load_daily > (prevLoadAvg * 1.5) && recovery_score < 70) {
            label = "Rest (High Strain)";
            color = 'red';
            reasons.push("Acute training load spike");
        }

        if (metrics_z.hrv !== null && metrics_z.hrv < -0.5) reasons.push("HRV below baseline");
        if (metrics_z.rhr !== null && metrics_z.rhr < -0.5) reasons.push("Resting HR elevated");
        if ((sleep_debt_7d || 0) > 5) reasons.push("Significant sleep debt");
        if (recovery_score < 40) reasons.push("System stressed");

        readiness = { score: recovery_score, label, color, reasons };
    }

    derived.push({
        date: today.date,
        // New Energy Fields
        distance_km: dist.km,
        distance_miles: dist.miles,
        bmr_kcal: bmr,
        active_kcal: activeKcal,
        tdee_kcal: tdee,
        // Existing
        sleep_hours,
        sleep_debt_daily,
        sleep_debt_7d,
        training_load_daily,
        training_load_7d,
        recovery_score,
        recovery_7d_avg,
        stress_score,
        baseline_status,
        baseline_days_used,
        missing_signals,
        readiness,
        metrics_z
    });
  });

  return derived;
};

// --- Helpers ---

// Get data window ending at index (exclusive if offset=1, inclusive if offset=0)
function getWindow(data: any[], currentIndex: number, size: number, offset: number = 0) {
    const start = Math.max(0, currentIndex - size + 1 - offset);
    const end = currentIndex + 1 - offset; 
    return data.slice(start, Math.max(start, end));
}

function getStats(values: (number | null | undefined)[]) {
    const valid = values.filter(v => v !== null && v !== undefined && !isNaN(v)) as number[];
    if (valid.length < 2) return null; // Need at least 2 points for std dev
    
    const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
    const variance = valid.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / valid.length;
    return { mean, std: Math.sqrt(variance) };
}

function clampZ(z: number) {
    return Math.max(-2, Math.min(2, z));
}
