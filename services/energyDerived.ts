import { UserProfile, HealthTimeseriesRow } from '../types';

// Defaults
const DEFAULT_HEIGHT = 175; // cm
const DEFAULT_WEIGHT = 75; // kg
const DEFAULT_AGE = 30;
const DEFAULT_GENDER = 'MALE';

/**
 * Calculates derived distance based on steps and profile stride length.
 */
export const calculateDistance = (steps: number, profile?: UserProfile): { km: number; miles: number } => {
  const height = profile?.height_cm || DEFAULT_HEIGHT;
  const gender = profile?.gender || DEFAULT_GENDER;
  
  // Stride length estimation
  // Male: height * 0.415, Female: height * 0.413
  const strideFactor = gender === 'MALE' ? 0.415 : 0.413;
  const strideMeters = (height * strideFactor) / 100;
  
  const distanceMeters = steps * strideMeters;
  const distanceKm = distanceMeters / 1000;
  const distanceMiles = distanceKm * 0.621371;
  
  return {
    km: parseFloat(distanceKm.toFixed(2)),
    miles: parseFloat(distanceMiles.toFixed(2))
  };
};

/**
 * Calculates BMR using Mifflin-St Jeor equation.
 */
export const calculateBMR = (currentWeight: number | null, lastKnownWeight: number | null, profile?: UserProfile): number => {
  const weight = currentWeight || lastKnownWeight || profile?.weight_kg || DEFAULT_WEIGHT;
  const height = profile?.height_cm || DEFAULT_HEIGHT;
  const age = profile?.age || DEFAULT_AGE;
  const gender = profile?.gender || DEFAULT_GENDER;
  
  // Mifflin-St Jeor
  // Men: 10W + 6.25H - 5A + 5
  // Women: 10W + 6.25H - 5A - 161
  let bmr = (10 * weight) + (6.25 * height) - (5 * age);
  
  if (gender === 'MALE') {
    bmr += 5;
  } else {
    bmr -= 161;
  }
  
  return Math.round(bmr);
};

/**
 * Calculates Active Calories burned.
 * Uses HR Zones (METs) if available, otherwise Step fallback.
 */
export const calculateActiveCalories = (row: HealthTimeseriesRow, weightVal: number): number => {
  // MET values: Fat Burn 4.5, Cardio 8.5, Peak 12.5
  // kcal/min = (MET * 3.5 * weight_kg) / 200
  
  const hasZones = (row.hr_zone_fat_burn_minutes || 0) + (row.hr_zone_cardio_minutes || 0) + (row.hr_zone_peak_minutes || 0) > 0;
  
  if (hasZones) {
    const fatKcal = ((row.hr_zone_fat_burn_minutes || 0) * (4.5 * 3.5 * weightVal) / 200);
    const cardioKcal = ((row.hr_zone_cardio_minutes || 0) * (8.5 * 3.5 * weightVal) / 200);
    const peakKcal = ((row.hr_zone_peak_minutes || 0) * (12.5 * 3.5 * weightVal) / 200);
    return Math.round(fatKcal + cardioKcal + peakKcal);
  } else {
    // Fallback: 0.04 kcal per step (very rough approximation)
    return Math.round(row.steps * 0.04);
  }
};

/**
 * Calculates TDEE (Total Daily Energy Expenditure).
 */
export const calculateTDEE = (bmr: number, activeKcal: number): number => {
  return bmr + activeKcal;
};
