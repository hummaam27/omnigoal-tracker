
export enum GoalCategory {
  LEARNING = 'LEARNING',
  BODY = 'BODY',
  PROJECTS = 'PROJECTS',
  WORKOUT = 'WORKOUT',
  CODE_MASTER = 'CODE_MASTER',
  NEWS_UPDATE = 'NEWS_UPDATE',
  DASHBOARD = 'DASHBOARD',
  SETTINGS = 'SETTINGS'
}

export interface LearningItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface LearningTopic {
  id: string;
  title: string;
  items: LearningItem[];
}

export interface BodyMetric {
  id: string;
  date: string;
  weight?: number;
  sleepHours?: number;
  bloodSugar?: number;
  caloriesIn?: number;
}

export enum Quarter {
  Q1 = 'Q1',
  Q2 = 'Q2',
  Q3 = 'Q3',
  Q4 = 'Q4'
}

export interface ProjectGoal {
  id: string;
  title: string;
  description: string;
  quarter: Quarter;
  status: 'planned' | 'in-progress' | 'completed';
}

export interface ProjectBoard {
  id: string;
  name: string;
  goals: ProjectGoal[];
}

export type WorkoutType = 'strength' | 'peloton' | 'mobility';

export interface SetLog {
  id: string;
  setNumber: number;
  targetRepsMin: number;
  targetRepsMax: number;
  weight: number;
  reps: number | null;
  rpe: number | null;
  completed: boolean;
}

export interface ExerciseLog {
  id: string;
  name: string;
  order: number;
  sets: SetLog[];
  restTimerSeconds?: number;
  note?: string;
}

export interface WorkoutSession {
  id: string;
  templateId?: string;
  title: string;
  type: WorkoutType;
  date: string;
  status: 'scheduled' | 'completed' | 'skipped';
  completedAt?: string;
  durationMinutes?: number;
  exercises: ExerciseLog[];
  notes?: string;
  rpeGlobal?: number;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  type: WorkoutType;
  description: string;
  defaultExercises: {
    name: string;
    sets: number;
    repsMin: number;
    repsMax: number;
    restSec: number;
  }[];
}

export interface CoachMessage {
  id: string;
  date: string;
  type: 'daily_summary' | 'warning' | 'motivation' | 'adjustment';
  text: string;
  context?: any;
}

export interface WorkoutProgram {
  id: string;
  title: string;
  startDate: string;
  currentMonth: number;
  goalText: string;
  isActive: boolean;
  sessions: WorkoutSession[];
  templates: WorkoutTemplate[];
  coachMessages: CoachMessage[];
  kpiSnapshots: any[];
}

// --- Code Master Interfaces ---

export type CodeTopic = 'SQL' | 'DAX' | 'Python';

export interface LearningProfile {
  userBackground: string; // Manual context
  aiAssessment: string; // AI generated summary
  skillsMastered: string[];
  skillsLearning: string[];
  lastUpdated: string;
}

export interface CodeChallenge {
  id: string;
  title: string;
  scenario: string;
  description: string;
  expectedOutcome: string;
  difficulty: number;
  hints?: string[];
  starterCode?: string | null;
}

export interface CodeProgress {
  sql: { 
    level: number; 
    xp: number; 
    currentTopic: string;
  };
  dax: {
    level: number;
    xp: number;
    currentTopic: string;
  };
  python: { 
    level: number; 
    xp: number; 
    currentTopic: string;
  };
  profile: LearningProfile;
  history: Array<{
    id: string;
    topic: CodeTopic;
    title: string;
    result: 'pass' | 'fail';
    feedback: string;
    date: string;
  }>;
}

export interface AppData {
  learning: LearningTopic[];
  body: BodyMetric[];
  projects: ProjectBoard[];
  workout: WorkoutProgram | null;
  codeMaster?: CodeProgress | null;
}

export interface UserProfile {
  height_cm?: number;
  weight_kg?: number;
  age?: number;
  gender?: 'MALE' | 'FEMALE';
}

export interface HealthActivity {
  steps: number;
  calories_out?: number;
  distance_total?: number;
  active_minutes?: number;
  sedentary_minutes?: number;
  very_active_minutes?: number;
  fairly_active_minutes?: number;
  lightly_active_minutes?: number;
}

export interface HealthSleep {
  minutes_asleep: number;
  minutes_in_bed: number;
  efficiency: number;
  start_time?: string;
  end_time?: string;
}

export interface HealthHeart {
  resting_hr: number;
  zones?: {
    fat_burn: number;
    cardio: number;
    peak: number;
  };
}

export interface HealthLatest {
  updated_at: string;
  date: string;
  profile?: UserProfile;
  activity: HealthActivity;
  sleep: HealthSleep;
  heart: HealthHeart;
  hrv?: {
    hrv_rmssd: number | null;
  };
  errors?: string[];
  csv?: {
    path: string;
    status: string;
  };
}

export interface HealthTimeseriesRow {
  date: string;
  steps: number;
  distance_total: number;
  active_minutes: number;
  sedentary_minutes: number;
  very_active_minutes: number;
  fairly_active_minutes: number;
  lightly_active_minutes: number;
  sleep_minutes_asleep: number;
  sleep_minutes_in_bed: number;
  sleep_efficiency: number;
  sleep_start: string;
  sleep_end: string;
  resting_hr: number;
  hr_zone_fat_burn_minutes: number;
  hr_zone_cardio_minutes: number;
  hr_zone_peak_minutes: number;
  hrv_rmssd: number | null;
  weight: number | null;
  vo2max: string | number | null;
}

export interface DerivedDailyData {
  date: string;
  sleep_hours: number | null;
  distance_km: number | null;
  distance_miles: number | null;
  bmr_kcal: number | null;
  active_kcal: number | null;
  tdee_kcal: number | null;
  sleep_debt_daily: number | null;
  sleep_debt_7d: number | null;
  training_load_daily: number | null;
  training_load_7d: number | null;
  recovery_score: number | null;
  recovery_7d_avg: number | null;
  stress_score: number | null;
  baseline_status: 'ok' | 'building';
  baseline_days_used: number;
  missing_signals: string[];
  readiness: {
    score: number;
    label: string;
    color: 'green' | 'yellow' | 'red';
    reasons: string[];
  } | null;
  metrics_z?: {
    hrv: number | null;
    rhr: number | null;
    sleep: number | null;
  };
}

// ============================================================================
// USER SETTINGS & PREFERENCES
// ============================================================================

export interface UserSettings {
  profile: {
    name: string;
    height_cm: number;
    weight_kg: number;
    age: number;
    gender: 'MALE' | 'FEMALE';
    activityLevel: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  };
  goals: {
    targetSleepHours: number;
    targetSteps: number;
    targetCalories: number;
    workoutDaysPerWeek: number;
    learningMinutesPerDay: number;
  };
  preferences: {
    theme: 'light' | 'dark' | 'system';
    notifications: boolean;
    weekStartsOn: 'sunday' | 'monday';
    units: 'metric' | 'imperial';
  };
  aiCoach: {
    coachingStyle: 'supportive' | 'challenging' | 'balanced';
    focusAreas: ('health' | 'fitness' | 'learning' | 'projects' | 'code')[];
    briefingTime: string; // HH:MM format
    enableDailyBriefing: boolean;
  };
}

export interface SmartAlert {
  id: string;
  type: 'warning' | 'info' | 'success' | 'critical';
  category: 'health' | 'fitness' | 'learning' | 'projects' | 'code' | 'system';
  title: string;
  message: string;
  actionLabel?: string;
  actionCategory?: GoalCategory;
  createdAt: string;
  expiresAt?: string;
  dismissed: boolean;
  priority: number; // 1-10, higher = more important
}

export interface WeeklyReportData {
  weekOf: string;
  healthScore: number;
  productivityScore: number;
  consistencyScore: number;
  highlights: string[];
  improvements: string[];
  recommendations: string[];
}

// Extended AppData with new features
export interface AppDataV2 extends AppData {
  settings?: UserSettings;
  alerts?: SmartAlert[];
  weeklyReports?: WeeklyReportData[];
  lastBriefingDate?: string;
}
