import { 
  AppData, 
  DerivedDailyData, 
  HealthTimeseriesRow, 
  WorkoutSession,
  LearningTopic,
  ProjectBoard,
  CodeProgress
} from "../types";
import { chatCompletionJSON, generateText, ChatMessage } from "./openaiService";

// ============================================================================
// TYPES
// ============================================================================

export interface AIInsight {
  id: string;
  type: 'warning' | 'opportunity' | 'achievement' | 'recommendation' | 'pattern';
  priority: 'high' | 'medium' | 'low';
  category: 'health' | 'fitness' | 'learning' | 'projects' | 'code' | 'general';
  title: string;
  message: string;
  actionable?: string;
  data?: Record<string, any>;
  createdAt: string;
}

export interface DailyBriefing {
  greeting: string;
  overallStatus: 'excellent' | 'good' | 'moderate' | 'needs_attention';
  todaysFocus: string;
  insights: AIInsight[];
  scheduledItems: {
    type: 'workout' | 'learning' | 'project';
    title: string;
    recommendation: string;
  }[];
  motivationalNote: string;
  weeklyProgress: {
    area: string;
    trend: 'up' | 'down' | 'stable';
    summary: string;
  }[];
}

export interface WeeklyReport {
  weekOf: string;
  executiveSummary: string;
  healthScore: number;
  productivityScore: number;
  consistencyScore: number;
  highlights: string[];
  areasForImprovement: string[];
  nextWeekRecommendations: string[];
  detailedAnalysis: {
    health: string;
    fitness: string;
    learning: string;
    projects: string;
  };
}

export interface SmartGoalSuggestion {
  category: 'health' | 'fitness' | 'learning' | 'projects' | 'code';
  title: string;
  description: string;
  rationale: string;
  difficulty: 'easy' | 'moderate' | 'challenging';
  timeframe: string;
  milestones: string[];
  successMetrics: string[];
}

// ============================================================================
// CONTEXT BUILDERS
// ============================================================================

const buildHealthContext = (
  timeseries: HealthTimeseriesRow[], 
  derived: DerivedDailyData[]
): string => {
  if (!timeseries.length || !derived.length) {
    return "No health data available.";
  }

  const last7Days = derived.slice(-7);
  const last30Days = derived.slice(-30);
  const today = derived[derived.length - 1];

  const avg7d = {
    sleep: last7Days.filter(d => d.sleep_hours).reduce((a, d) => a + (d.sleep_hours || 0), 0) / last7Days.filter(d => d.sleep_hours).length || 0,
    recovery: last7Days.filter(d => d.recovery_score).reduce((a, d) => a + (d.recovery_score || 0), 0) / last7Days.filter(d => d.recovery_score).length || 0,
  };

  const avg30d = {
    sleep: last30Days.filter(d => d.sleep_hours).reduce((a, d) => a + (d.sleep_hours || 0), 0) / last30Days.filter(d => d.sleep_hours).length || 0,
    recovery: last30Days.filter(d => d.recovery_score).reduce((a, d) => a + (d.recovery_score || 0), 0) / last30Days.filter(d => d.recovery_score).length || 0,
  };

  const sleepTrend = avg7d.sleep > avg30d.sleep ? 'improving' : avg7d.sleep < avg30d.sleep - 0.5 ? 'declining' : 'stable';
  const recoveryTrend = avg7d.recovery > avg30d.recovery ? 'improving' : avg7d.recovery < avg30d.recovery - 5 ? 'declining' : 'stable';

  return `HEALTH: Recovery ${today?.recovery_score ?? 'N/A'}/100, Sleep ${today?.sleep_hours?.toFixed(1) ?? 'N/A'}h, 7d Avg Sleep ${avg7d.sleep.toFixed(1)}h, Trends: Sleep ${sleepTrend}, Recovery ${recoveryTrend}`;
};

const buildWorkoutContext = (sessions: WorkoutSession[]): string => {
  if (!sessions.length) return "No workout data.";
  const completed = sessions.filter(s => s.status === 'completed').length;
  const total = sessions.length;
  return `WORKOUTS: ${completed}/${total} completed (${((completed/total)*100).toFixed(0)}%)`;
};

const buildLearningContext = (topics: LearningTopic[]): string => {
  if (!topics.length) return "No learning goals.";
  const totalItems = topics.reduce((acc, t) => acc + t.items.length, 0);
  const completedItems = topics.reduce((acc, t) => acc + t.items.filter(i => i.completed).length, 0);
  return `LEARNING: ${completedItems}/${totalItems} items completed across ${topics.length} topics`;
};

const buildProjectsContext = (boards: ProjectBoard[]): string => {
  if (!boards.length) return "No projects.";
  const allGoals = boards.flatMap(b => b.goals);
  const completed = allGoals.filter(g => g.status === 'completed').length;
  return `PROJECTS: ${completed}/${allGoals.length} goals completed`;
};

const buildCodeMasterContext = (progress: CodeProgress | null | undefined): string => {
  if (!progress) return "No coding data.";
  return `CODE: SQL L${progress.sql.level}, DAX L${progress.dax.level}, Python L${progress.python.level}`;
};

// ============================================================================
// CORE AI FUNCTIONS
// ============================================================================

export const generateDailyBriefing = async (
  appData: AppData,
  healthTimeseries: HealthTimeseriesRow[],
  derivedData: DerivedDailyData[]
): Promise<DailyBriefing> => {
  const context = [
    buildHealthContext(healthTimeseries, derivedData),
    buildWorkoutContext(appData.workout?.sessions || []),
    buildLearningContext(appData.learning),
    buildProjectsContext(appData.projects),
    buildCodeMasterContext(appData.codeMaster)
  ].join('\n');

  const hour = new Date().getHours();
  const timeOfDay = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';

  try {
    const messages: ChatMessage[] = [
      { role: 'system', content: 'You are a performance coach. Generate daily briefings as JSON.' },
      { role: 'user', content: `Briefing for ${timeOfDay}. Data:\n${context}\n\nReturn JSON: {"greeting":"string","overallStatus":"excellent|good|moderate|needs_attention","todaysFocus":"string","insights":[{"type":"warning|opportunity|achievement|recommendation|pattern","priority":"high|medium|low","category":"health|fitness|learning|projects|code|general","title":"string","message":"string","actionable":"string"}],"scheduledItems":[{"type":"workout|learning|project","title":"string","recommendation":"string"}],"motivationalNote":"string","weeklyProgress":[{"area":"string","trend":"up|down|stable","summary":"string"}]}` }
    ];

    const briefing = await chatCompletionJSON<DailyBriefing>({ messages, maxTokens: 2048 });
    if (briefing.insights) {
      briefing.insights = briefing.insights.map((insight: any) => ({
        ...insight,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString()
      }));
    }
    return briefing;
  } catch (error) {
    console.error("Daily Briefing Error:", error);
    return {
      greeting: `Good ${timeOfDay}!`,
      overallStatus: 'moderate',
      todaysFocus: "Review your goals",
      insights: [],
      scheduledItems: [],
      motivationalNote: "Every day is a new opportunity.",
      weeklyProgress: []
    };
  }
};

export const generateWeeklyReport = async (
  appData: AppData,
  healthTimeseries: HealthTimeseriesRow[],
  derivedData: DerivedDailyData[]
): Promise<WeeklyReport> => {
  const context = [
    buildHealthContext(healthTimeseries, derivedData),
    buildWorkoutContext(appData.workout?.sessions || []),
    buildLearningContext(appData.learning),
    buildProjectsContext(appData.projects),
    buildCodeMasterContext(appData.codeMaster)
  ].join('\n');

  try {
    const messages: ChatMessage[] = [
      { role: 'system', content: 'You are a performance analyst. Generate weekly reports as JSON.' },
      { role: 'user', content: `Weekly report. Data:\n${context}\n\nReturn JSON: {"weekOf":"string","executiveSummary":"string","healthScore":number,"productivityScore":number,"consistencyScore":number,"highlights":["string"],"areasForImprovement":["string"],"nextWeekRecommendations":["string"],"detailedAnalysis":{"health":"string","fitness":"string","learning":"string","projects":"string"}}` }
    ];
    return await chatCompletionJSON<WeeklyReport>({ messages, maxTokens: 2048 });
  } catch (error) {
    console.error("Weekly Report Error:", error);
    throw error;
  }
};

export const generateSmartGoalSuggestions = async (
  appData: AppData,
  healthTimeseries: HealthTimeseriesRow[],
  derivedData: DerivedDailyData[]
): Promise<SmartGoalSuggestion[]> => {
  const context = [
    buildHealthContext(healthTimeseries, derivedData),
    buildWorkoutContext(appData.workout?.sessions || []),
    buildLearningContext(appData.learning),
    buildProjectsContext(appData.projects),
    buildCodeMasterContext(appData.codeMaster)
  ].join('\n');

  try {
    const messages: ChatMessage[] = [
      { role: 'system', content: 'You are a goal-setting expert. Generate SMART goals as JSON.' },
      { role: 'user', content: `Suggest 3-5 goals. Data:\n${context}\n\nReturn JSON: {"suggestions":[{"category":"health|fitness|learning|projects|code","title":"string","description":"string","rationale":"string","difficulty":"easy|moderate|challenging","timeframe":"string","milestones":["string"],"successMetrics":["string"]}]}` }
    ];
    const result = await chatCompletionJSON<{ suggestions: SmartGoalSuggestion[] }>({ messages, maxTokens: 2048 });
    return result.suggestions || [];
  } catch (error) {
    console.error("Goal Suggestions Error:", error);
    return [];
  }
};

export const getContextualAdvice = async (
  question: string,
  appData: AppData,
  healthTimeseries: HealthTimeseriesRow[],
  derivedData: DerivedDailyData[]
): Promise<string> => {
  const context = [
    buildHealthContext(healthTimeseries, derivedData),
    buildWorkoutContext(appData.workout?.sessions || []),
    buildLearningContext(appData.learning),
    buildProjectsContext(appData.projects)
  ].join('\n');

  try {
    return await generateText(`Question: ${question}\n\nContext:\n${context}`, "You are a personal coach. Give specific advice.");
  } catch (error) {
    console.error("Contextual Advice Error:", error);
    return "I'm having trouble connecting. Please try again.";
  }
};