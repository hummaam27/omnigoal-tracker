import { 
  AppData, 
  DerivedDailyData, 
  SmartAlert, 
  GoalCategory,
  WorkoutSession
} from "../types";

/**
 * Smart Alerts Service
 * Generates intelligent, context-aware alerts based on user data patterns
 */

export const generateSmartAlerts = (
  appData: AppData,
  derivedData: DerivedDailyData[]
): SmartAlert[] => {
  const alerts: SmartAlert[] = [];
  const now = new Date();
  const today = derivedData.length > 0 ? derivedData[derivedData.length - 1] : null;
  const last7Days = derivedData.slice(-7);
  const last14Days = derivedData.slice(-14);

  // ============================================================================
  // HEALTH ALERTS
  // ============================================================================

  // 1. Critical Recovery Alert
  if (today && today.recovery_score !== null && today.recovery_score < 40) {
    alerts.push({
      id: crypto.randomUUID(),
      type: 'critical',
      category: 'health',
      title: 'Recovery Critical',
      message: `Your recovery score is ${today.recovery_score}/100. Your body needs rest. Consider taking today off from intense training.`,
      actionLabel: 'View Health Data',
      actionCategory: GoalCategory.BODY,
      createdAt: now.toISOString(),
      dismissed: false,
      priority: 10
    });
  }

  // 2. Sleep Debt Warning
  if (today && today.sleep_debt_7d !== null && today.sleep_debt_7d > 5) {
    alerts.push({
      id: crypto.randomUUID(),
      type: 'warning',
      category: 'health',
      title: 'Significant Sleep Debt',
      message: `You've accumulated ${today.sleep_debt_7d.toFixed(1)} hours of sleep debt this week. Prioritize getting to bed earlier tonight.`,
      actionLabel: 'View Sleep Data',
      actionCategory: GoalCategory.BODY,
      createdAt: now.toISOString(),
      dismissed: false,
      priority: 8
    });
  }

  // 3. Overtraining Warning
  const avgLoad7d = last7Days.filter(d => d.training_load_daily).reduce((a, d) => a + (d.training_load_daily || 0), 0) / 7;
  const avgLoad14d = last14Days.filter(d => d.training_load_daily).reduce((a, d) => a + (d.training_load_daily || 0), 0) / 14;
  
  if (avgLoad7d > avgLoad14d * 1.5 && avgLoad7d > 50) {
    alerts.push({
      id: crypto.randomUUID(),
      type: 'warning',
      category: 'fitness',
      title: 'Training Load Spike',
      message: `Your training load has increased significantly. Consider a recovery day to prevent overtraining.`,
      actionLabel: 'View Workout Plan',
      actionCategory: GoalCategory.WORKOUT,
      createdAt: now.toISOString(),
      dismissed: false,
      priority: 7
    });
  }

  // 4. Recovery Trend Alert
  const recoveryTrend = calculateTrend(last7Days.map(d => d.recovery_score).filter(Boolean) as number[]);
  if (recoveryTrend < -5) {
    alerts.push({
      id: crypto.randomUUID(),
      type: 'warning',
      category: 'health',
      title: 'Recovery Declining',
      message: `Your recovery has been trending downward. Review your sleep, stress, and training balance.`,
      actionLabel: 'View Trends',
      actionCategory: GoalCategory.BODY,
      createdAt: now.toISOString(),
      dismissed: false,
      priority: 6
    });
  }

  // ============================================================================
  // FITNESS ALERTS
  // ============================================================================

  // 5. Workout Streak Alert
  const workoutSessions = appData.workout?.sessions || [];
  const streak = calculateWorkoutStreak(workoutSessions);
  
  if (streak >= 7) {
    alerts.push({
      id: crypto.randomUUID(),
      type: 'success',
      category: 'fitness',
      title: `${streak} Day Streak! 🔥`,
      message: `You've completed ${streak} consecutive days of workouts. Keep the momentum going!`,
      createdAt: now.toISOString(),
      dismissed: false,
      priority: 3
    });
  }

  // 6. Missed Workouts Alert
  const missedThisWeek = workoutSessions.filter(s => {
    const sessionDate = new Date(s.date);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return sessionDate >= weekAgo && s.status === 'skipped';
  }).length;

  if (missedThisWeek >= 3) {
    alerts.push({
      id: crypto.randomUUID(),
      type: 'warning',
      category: 'fitness',
      title: 'Workout Consistency',
      message: `You've missed ${missedThisWeek} workouts this week. Even a 20-minute session counts!`,
      actionLabel: 'View Schedule',
      actionCategory: GoalCategory.WORKOUT,
      createdAt: now.toISOString(),
      dismissed: false,
      priority: 5
    });
  }

  // ============================================================================
  // LEARNING ALERTS
  // ============================================================================

  // 7. Learning Progress Alert
  const allItems = appData.learning.flatMap(t => t.items);
  const completedItems = allItems.filter(i => i.completed).length;
  const completionRate = allItems.length > 0 ? (completedItems / allItems.length) * 100 : 0;

  if (completionRate >= 80 && allItems.length >= 5) {
    alerts.push({
      id: crypto.randomUUID(),
      type: 'success',
      category: 'learning',
      title: 'Learning Milestone! 🎯',
      message: `You've completed ${completionRate.toFixed(0)}% of your learning goals. Time to add new challenges!`,
      actionLabel: 'Add New Goals',
      actionCategory: GoalCategory.LEARNING,
      createdAt: now.toISOString(),
      dismissed: false,
      priority: 4
    });
  }

  // 8. Stale Learning Topics
  const inProgressTopics = appData.learning.filter(t => {
    const completed = t.items.filter(i => i.completed).length;
    return completed > 0 && completed < t.items.length;
  });

  if (inProgressTopics.length >= 3) {
    alerts.push({
      id: crypto.randomUUID(),
      type: 'info',
      category: 'learning',
      title: 'Focus Recommendation',
      message: `You have ${inProgressTopics.length} topics in progress. Consider focusing on completing one before starting another.`,
      actionLabel: 'View Topics',
      actionCategory: GoalCategory.LEARNING,
      createdAt: now.toISOString(),
      dismissed: false,
      priority: 3
    });
  }

  // ============================================================================
  // PROJECT ALERTS
  // ============================================================================

  // 9. Quarter End Approaching
  const currentMonth = now.getMonth();
  const daysUntilQuarterEnd = getDaysUntilQuarterEnd(now);
  const currentQ = `Q${Math.ceil((currentMonth + 1) / 3)}`;
  
  const currentQuarterGoals = appData.projects.flatMap(b => b.goals).filter(g => g.quarter === currentQ);
  const incompleteGoals = currentQuarterGoals.filter(g => g.status !== 'completed');

  if (daysUntilQuarterEnd <= 14 && incompleteGoals.length > 0) {
    alerts.push({
      id: crypto.randomUUID(),
      type: 'warning',
      category: 'projects',
      title: 'Quarter Ending Soon',
      message: `${daysUntilQuarterEnd} days left in ${currentQ}. You have ${incompleteGoals.length} incomplete goals.`,
      actionLabel: 'Review Projects',
      actionCategory: GoalCategory.PROJECTS,
      createdAt: now.toISOString(),
      dismissed: false,
      priority: 6
    });
  }

  // ============================================================================
  // CODE MASTER ALERTS
  // ============================================================================

  // 10. Code Practice Reminder
  const codeProgress = appData.codeMaster;
  if (codeProgress) {
    const lastChallenge = codeProgress.history[codeProgress.history.length - 1];
    if (lastChallenge) {
      const daysSinceLastChallenge = Math.floor(
        (now.getTime() - new Date(lastChallenge.date).getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysSinceLastChallenge >= 3) {
        alerts.push({
          id: crypto.randomUUID(),
          type: 'info',
          category: 'code',
          title: 'Code Practice Due',
          message: `It's been ${daysSinceLastChallenge} days since your last coding challenge. Keep your skills sharp!`,
          actionLabel: 'Start Challenge',
          actionCategory: GoalCategory.CODE_MASTER,
          createdAt: now.toISOString(),
          dismissed: false,
          priority: 4
        });
      }
    }

    // Level up celebration
    const totalXP = codeProgress.sql.xp + codeProgress.dax.xp + codeProgress.python.xp;
    if (totalXP > 0 && totalXP % 500 < 50) { // Near a 500 XP milestone
      alerts.push({
        id: crypto.randomUUID(),
        type: 'success',
        category: 'code',
        title: 'XP Milestone Approaching! 🚀',
        message: `You're close to ${Math.ceil(totalXP / 500) * 500} total XP! Complete a few more challenges to hit this milestone.`,
        actionLabel: 'Continue Learning',
        actionCategory: GoalCategory.CODE_MASTER,
        createdAt: now.toISOString(),
        dismissed: false,
        priority: 3
      });
    }
  }

  // Sort by priority (highest first)
  return alerts.sort((a, b) => b.priority - a.priority);
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function calculateTrend(values: number[]): number {
  if (values.length < 2) return 0;
  
  const firstHalf = values.slice(0, Math.floor(values.length / 2));
  const secondHalf = values.slice(Math.floor(values.length / 2));
  
  const avgFirst = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
  const avgSecond = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
  
  return avgSecond - avgFirst;
}

function calculateWorkoutStreak(sessions: WorkoutSession[]): number {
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

function getDaysUntilQuarterEnd(date: Date): number {
  const month = date.getMonth();
  const quarterEndMonth = Math.ceil((month + 1) / 3) * 3 - 1; // 2, 5, 8, 11
  const quarterEnd = new Date(date.getFullYear(), quarterEndMonth + 1, 0); // Last day of quarter
  
  return Math.ceil((quarterEnd.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Filter alerts to show only relevant, non-dismissed ones
 */
export const getActiveAlerts = (alerts: SmartAlert[]): SmartAlert[] => {
  const now = new Date();
  return alerts.filter(alert => {
    if (alert.dismissed) return false;
    if (alert.expiresAt && new Date(alert.expiresAt) < now) return false;
    return true;
  });
};

/**
 * Get the most important alert for display
 */
export const getTopAlert = (alerts: SmartAlert[]): SmartAlert | null => {
  const active = getActiveAlerts(alerts);
  return active.length > 0 ? active[0] : null;
};
