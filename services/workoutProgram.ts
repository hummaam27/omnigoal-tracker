
import { WorkoutProgram, WorkoutTemplate, WorkoutSession, CoachMessage } from "../types";
import { getWorkoutCoachAdvice } from "./geminiService";

// --- 1. The Roadmap Text (Source of Truth) ---
export const ROADMAP_TEXT = `6-Month Home Recomp Roadmap (Peloton + Bowflex 50lb)

Objective: Belly fat loss + Chest/Shoulder hypertrophy.

Month 1: Activation & Habits
- Focus: Motor patterns, consistency.
- Schedule: 3x Full Body Strength, 2x Peloton (Zone 2).
- Diet: Hit protein goal daily.

Month 2-5: The Build (Hypertrophy)
- Focus: Upper/Lower Split. Volume increases.
- Schedule: 4x Strength (Upper A, Lower A, Upper B, Lower B), 2-3x Peloton.
- Progression: Add sets or reps every week.

Month 3 Add-on:
- Add 1 HIIT/Hill ride per week to Peloton.

Month 6: Peaking & Deload
- Focus: Intensity over volume.
- Schedule: 3-4x Strength, 2-3x Peloton.
- Final week: Deload (50% volume).
`;

// --- 2. Templates ---

const FULL_BODY_A: WorkoutTemplate = {
  id: 'tmpl_fb_a',
  name: 'Full Body A',
  type: 'strength',
  description: 'Month 1 Foundation',
  defaultExercises: [
    { name: 'Goblet Squat (Bowflex)', sets: 3, repsMin: 10, repsMax: 15, restSec: 60 },
    { name: 'Dumbbell Floor Press', sets: 3, repsMin: 8, repsMax: 12, restSec: 60 },
    { name: 'Single-Arm DB Row', sets: 3, repsMin: 10, repsMax: 12, restSec: 60 },
    { name: 'DB Overhead Press (Standing)', sets: 3, repsMin: 8, repsMax: 12, restSec: 90 },
    { name: 'Plank', sets: 3, repsMin: 30, repsMax: 60, restSec: 45 } // reps here = seconds
  ]
};

const FULL_BODY_B: WorkoutTemplate = {
  id: 'tmpl_fb_b',
  name: 'Full Body B',
  type: 'strength',
  description: 'Month 1 Foundation',
  defaultExercises: [
    { name: 'DB RDL (Romanian Deadlift)', sets: 3, repsMin: 10, repsMax: 15, restSec: 60 },
    { name: 'Pushups (Weighted if needed)', sets: 3, repsMin: 8, repsMax: 15, restSec: 60 },
    { name: 'DB Reverse Lunges', sets: 3, repsMin: 10, repsMax: 12, restSec: 60 },
    { name: 'DB Lateral Raises', sets: 3, repsMin: 12, repsMax: 15, restSec: 45 },
    { name: 'Hollow Body Hold', sets: 3, repsMin: 20, repsMax: 40, restSec: 45 }
  ]
};

const UPPER_A: WorkoutTemplate = {
  id: 'tmpl_up_a',
  name: 'Upper Body A (Chest/Delt Focus)',
  type: 'strength',
  description: 'Hypertrophy Focus',
  defaultExercises: [
    { name: 'DB Incline Bench Press', sets: 4, repsMin: 8, repsMax: 12, restSec: 90 },
    { name: 'DB Overhead Press (Seated)', sets: 3, repsMin: 8, repsMax: 12, restSec: 90 },
    { name: 'Chest Supported DB Row', sets: 3, repsMin: 10, repsMax: 15, restSec: 60 },
    { name: 'DB Lateral Raises', sets: 4, repsMin: 12, repsMax: 20, restSec: 45 },
    { name: 'DB Skullcrushers', sets: 3, repsMin: 10, repsMax: 15, restSec: 60 }
  ]
};

const LOWER_A: WorkoutTemplate = {
  id: 'tmpl_low_a',
  name: 'Lower Body A',
  type: 'strength',
  description: 'Legs & Core',
  defaultExercises: [
    { name: 'DB Split Squat', sets: 3, repsMin: 8, repsMax: 12, restSec: 90 },
    { name: 'DB RDL', sets: 4, repsMin: 8, repsMax: 12, restSec: 90 },
    { name: 'Goblet Squat', sets: 3, repsMin: 10, repsMax: 15, restSec: 60 },
    { name: 'Calf Raises', sets: 3, repsMin: 15, repsMax: 20, restSec: 45 },
    { name: 'Ab Wheel / Weighted Crunch', sets: 3, repsMin: 10, repsMax: 15, restSec: 60 }
  ]
};

const PELOTON_Z2: WorkoutTemplate = {
  id: 'tmpl_pelo_z2',
  name: 'Peloton Zone 2',
  type: 'peloton',
  description: 'Steady state cardio for fat loss foundation',
  defaultExercises: [
    { name: 'Ride Duration', sets: 1, repsMin: 30, repsMax: 45, restSec: 0 }
  ]
};

export const INITIAL_TEMPLATES = [FULL_BODY_A, FULL_BODY_B, UPPER_A, LOWER_A, PELOTON_Z2];

// --- 3. Initial State Generator ---

export const generateInitialProgram = (): WorkoutProgram => {
  return {
    id: crypto.randomUUID(),
    title: "6-Month Recomp Protocol",
    startDate: new Date().toISOString(),
    currentMonth: 1,
    goalText: ROADMAP_TEXT,
    isActive: true,
    sessions: [], // generated dynamically
    templates: INITIAL_TEMPLATES,
    coachMessages: [{
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      type: 'daily_summary',
      text: "Welcome to Day 1. We are starting Month 1: Activation. Your goal this week is simply hitting the 3 strength sessions and 2 rides. Don't worry about weight load yet, focus on form."
    }],
    kpiSnapshots: []
  };
};

// --- 4. Scheduler Logic (State Machine) ---

export const generateScheduleForDays = (program: WorkoutProgram, daysToGenerate: number = 7): WorkoutSession[] => {
  const newSessions: WorkoutSession[] = [];
  const today = new Date();
  
  // Logic based on Month Index
  // Month 1: Mon(FB A), Tue(Pelo), Wed(FB B), Thu(Pelo), Fri(FB A), Sat(Rest), Sun(Rest)
  // Month 2+: Mon(Up A), Tue(Low A), Wed(Pelo), Thu(Up A), Fri(Low A), Sat(Pelo), Sun(Rest)

  for (let i = 0; i < daysToGenerate; i++) {
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + i);
    const dayOfWeek = targetDate.getDay(); // 0 = Sun, 1 = Mon...
    const dateStr = targetDate.toISOString().split('T')[0];

    // Skip if already exists
    if (program.sessions.find(s => s.date === dateStr)) continue;

    let templateToUse: WorkoutTemplate | null = null;

    if (program.currentMonth === 1) {
      if (dayOfWeek === 1) templateToUse = FULL_BODY_A;
      if (dayOfWeek === 2) templateToUse = PELOTON_Z2;
      if (dayOfWeek === 3) templateToUse = FULL_BODY_B;
      if (dayOfWeek === 4) templateToUse = PELOTON_Z2;
      if (dayOfWeek === 5) templateToUse = FULL_BODY_A;
    } else {
      // Month 2+
      if (dayOfWeek === 1) templateToUse = UPPER_A;
      if (dayOfWeek === 2) templateToUse = LOWER_A;
      if (dayOfWeek === 3) templateToUse = PELOTON_Z2;
      if (dayOfWeek === 4) templateToUse = UPPER_A;
      if (dayOfWeek === 5) templateToUse = LOWER_A;
      if (dayOfWeek === 6) templateToUse = PELOTON_Z2;
    }

    if (templateToUse) {
      newSessions.push(createSessionFromTemplate(templateToUse, dateStr));
    }
  }

  return newSessions;
};

export const createSessionFromTemplate = (template: WorkoutTemplate, dateStr: string): WorkoutSession => {
  return {
    id: crypto.randomUUID(),
    templateId: template.id,
    title: template.name,
    type: template.type,
    date: dateStr,
    status: 'scheduled',
    exercises: template.defaultExercises.map((ex, idx) => ({
      id: crypto.randomUUID(),
      name: ex.name,
      order: idx,
      sets: Array.from({ length: ex.sets }).map((_, sIdx) => ({
        id: crypto.randomUUID(),
        setNumber: sIdx + 1,
        targetRepsMin: ex.repsMin,
        targetRepsMax: ex.repsMax,
        weight: 0, // Should look up last weight used ideally
        reps: null,
        rpe: null,
        completed: false
      }))
    }))
  };
};

// --- 5. Coach Logic (Hybrid: Rule Engine + AI) ---

export const generateCoachMessage = (program: WorkoutProgram): CoachMessage => {
  // FAST PATH: Return synchronous rule-based message immediately for UI responsiveness
  // The UI can optionally trigger the Async AI path
  
  const today = new Date();
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(today.getDate() - 7);

  const missed = program.sessions.filter(s => 
    new Date(s.date) < today && 
    new Date(s.date) > sevenDaysAgo && 
    s.status !== 'completed'
  ).length;

  const completed = program.sessions.filter(s => 
    new Date(s.date) < today && 
    new Date(s.date) > sevenDaysAgo && 
    s.status === 'completed'
  ).length;

  if (missed > 2) {
    return {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      type: 'warning',
      text: `Rule Engine Alert: You've missed ${missed} sessions. Let's aim to just hit the 20-minute mark today.`
    };
  }

  if (completed >= 4) {
    return {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      type: 'motivation',
      text: "Solid consistency. The rule engine suggests increasing weight by 5lbs on your main lifts."
    };
  }

  return {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    type: 'daily_summary',
    text: "Status: On Track. Stick to the plan today."
  };
};

export const generateAICoachMessage = async (program: WorkoutProgram, healthContext?: string): Promise<CoachMessage> => {
  const advice = await getWorkoutCoachAdvice(program, healthContext);
  return {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    type: advice.type,
    text: advice.text
  };
};
