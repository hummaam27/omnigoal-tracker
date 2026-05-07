import { 
  AppData, 
  DerivedDailyData, 
  HealthTimeseriesRow,
  WeeklyReportData
} from "../types";
import { generateJSON, generateText } from "./openaiService";

/**
 * Data Export & Report Generation Service
 */

// ============================================================================
// EXPORT FUNCTIONS
// ============================================================================

export const exportToJSON = (data: AppData): string => {
  return JSON.stringify(data, null, 2);
};

export const exportHealthDataToCSV = (timeseries: HealthTimeseriesRow[]): string => {
  if (timeseries.length === 0) return '';

  const headers = Object.keys(timeseries[0]);
  const rows = timeseries.map(row => 
    headers.map(h => {
      const val = (row as any)[h];
      return val === null || val === undefined ? '' : String(val);
    }).join(',')
  );

  return [headers.join(','), ...rows].join('\n');
};

export const exportLearningProgressToCSV = (data: AppData): string => {
  const rows: string[] = ['Topic,Item,Completed'];
  
  data.learning.forEach(topic => {
    topic.items.forEach(item => {
      rows.push(`"${topic.title}","${item.title}",${item.completed}`);
    });
  });

  return rows.join('\n');
};

export const exportWorkoutHistoryToCSV = (data: AppData): string => {
  if (!data.workout?.sessions) return '';

  const rows: string[] = ['Date,Title,Type,Status,Duration,RPE'];
  
  data.workout.sessions.forEach(session => {
    rows.push(`${session.date},"${session.title}",${session.type},${session.status},${session.durationMinutes || ''},${session.rpeGlobal || ''}`);
  });

  return rows.join('\n');
};

export const exportProjectsToCSV = (data: AppData): string => {
  const rows: string[] = ['Board,Goal,Quarter,Status,Description'];
  
  data.projects.forEach(board => {
    board.goals.forEach(goal => {
      rows.push(`"${board.name}","${goal.title}",${goal.quarter},${goal.status},"${goal.description}"`);
    });
  });

  return rows.join('\n');
};

// ============================================================================
// AI-POWERED REPORT GENERATION
// ============================================================================

export const generateWeeklyInsightsReport = async (
  appData: AppData,
  _healthTimeseries: HealthTimeseriesRow[],
  derivedData: DerivedDailyData[]
): Promise<WeeklyReportData> => {
  const last7Days = derivedData.slice(-7);
  
  // Calculate metrics
  const avgSleep = last7Days.filter(d => d.sleep_hours).reduce((a, d) => a + (d.sleep_hours || 0), 0) / last7Days.filter(d => d.sleep_hours).length || 0;
  const avgRecovery = last7Days.filter(d => d.recovery_score).reduce((a, d) => a + (d.recovery_score || 0), 0) / last7Days.filter(d => d.recovery_score).length || 0;
  
  const completedWorkouts = appData.workout?.sessions.filter(s => {
    const d = new Date(s.date);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return d >= weekAgo && s.status === 'completed';
  }).length || 0;

  const learningItems = appData.learning.flatMap(t => t.items);
  const completedLearning = learningItems.filter(i => i.completed).length;

  try {
    const prompt = `Generate a weekly performance report based on this data:

HEALTH METRICS (7-day):
- Average Sleep: ${avgSleep.toFixed(1)} hours
- Average Recovery: ${avgRecovery.toFixed(0)}/100
- Days with data: ${last7Days.length}

FITNESS:
- Workouts completed: ${completedWorkouts}
- Active program: ${appData.workout?.title || 'None'}

LEARNING:
- Topics: ${appData.learning.length}
- Items completed: ${completedLearning}/${learningItems.length}

PROJECTS:
- Active boards: ${appData.projects.length}
- Total goals: ${appData.projects.flatMap(b => b.goals).length}

Generate scores (0-100) for health, productivity, and consistency. Provide 3 highlights, 3 areas for improvement, and 3 recommendations for next week.

Return as JSON with this structure:
{
  "healthScore": number,
  "productivityScore": number,
  "consistencyScore": number,
  "highlights": ["string", "string", "string"],
  "improvements": ["string", "string", "string"],
  "recommendations": ["string", "string", "string"]
}`;

    const result = await generateJSON<any>(prompt, "You are a performance analyst. Always respond with valid JSON.");
    
    return {
      weekOf: new Date().toISOString().split('T')[0],
      healthScore: result.healthScore || 50,
      productivityScore: result.productivityScore || 50,
      consistencyScore: result.consistencyScore || 50,
      highlights: result.highlights || [],
      improvements: result.improvements || [],
      recommendations: result.recommendations || []
    };
  } catch (error) {
    console.error('Report generation error:', error);
    return {
      weekOf: new Date().toISOString().split('T')[0],
      healthScore: 50,
      productivityScore: 50,
      consistencyScore: 50,
      highlights: ['Data collected successfully'],
      improvements: ['Continue tracking for more insights'],
      recommendations: ['Maintain consistency in tracking']
    };
  }
};

export const generateMonthlyProgressReport = async (
  appData: AppData,
  derivedData: DerivedDailyData[]
): Promise<string> => {
  const last30Days = derivedData.slice(-30);
  
  const avgSleep = last30Days.filter(d => d.sleep_hours).reduce((a, d) => a + (d.sleep_hours || 0), 0) / last30Days.filter(d => d.sleep_hours).length || 0;
  const avgRecovery = last30Days.filter(d => d.recovery_score).reduce((a, d) => a + (d.recovery_score || 0), 0) / last30Days.filter(d => d.recovery_score).length || 0;

  try {
    const prompt = `Generate a comprehensive monthly progress report in markdown format.

DATA SUMMARY (30 days):
- Average Sleep: ${avgSleep.toFixed(1)} hours/night
- Average Recovery: ${avgRecovery.toFixed(0)}/100
- Learning Topics: ${appData.learning.length}
- Learning Items Completed: ${appData.learning.flatMap(t => t.items).filter(i => i.completed).length}
- Project Boards: ${appData.projects.length}
- Workout Sessions: ${appData.workout?.sessions.length || 0}
- Code Challenges Completed: ${appData.codeMaster?.history.length || 0}

Create a professional report with:
1. Executive Summary
2. Health & Wellness Analysis
3. Fitness Progress
4. Learning Achievements
5. Project Status
6. Recommendations for Next Month

Use markdown formatting with headers, bullet points, and emphasis.`;

    return await generateText(prompt, "You are a professional report writer. Generate well-formatted markdown reports.");
  } catch (error) {
    console.error('Monthly report error:', error);
    return '# Monthly Report\n\nUnable to generate report. Please try again later.';
  }
};

// ============================================================================
// DOWNLOAD HELPERS
// ============================================================================

export const downloadFile = (content: string, filename: string, type: string = 'text/plain') => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const downloadJSON = (data: AppData, filename: string = 'omnigoal-export.json') => {
  downloadFile(exportToJSON(data), filename, 'application/json');
};

export const downloadCSV = (content: string, filename: string) => {
  downloadFile(content, filename, 'text/csv');
};
