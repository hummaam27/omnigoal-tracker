import { AppData, WorkoutProgram, CodeTopic, CodeChallenge, LearningProfile } from "../types";
import { generateText, generateJSON } from "./openaiService";

export const generateInsight = async (data: AppData): Promise<string> => {
  try {
    const prompt = `
      Analyze this user's dashboard data:
      - Learning Goals: ${data.learning.length} stacks
      - Projects: ${data.projects.length} active boards
      - Code Progress: SQL Level ${data.codeMaster?.sql.level}
      
      Provide a 2-sentence executive summary and one high-impact suggestion.
    `;
    
    return await generateText(prompt, "You are a productivity coach providing brief, actionable insights.");
  } catch (error) {
    console.error("OpenAI Insight Error:", error);
    return "AI Insight unavailable (Check API Key)";
  }
};

export const suggestTopicBreakdown = async (topic: string): Promise<{ title: string; items: string[] }> => {
  try {
    const prompt = `Break down the learning topic "${topic}" into 5-7 specific, actionable study steps or sub-skills. Return ONLY JSON in this format: { "title": "${topic}", "items": ["step 1", "step 2"] }`;
    
    return await generateJSON<{ title: string; items: string[] }>(prompt);
  } catch (error) {
    console.error("OpenAI Topic Error:", error);
    return { title: topic, items: ["Manual Item 1", "Manual Item 2"] };
  }
};

// --- Code Master AI Logic ---

const CURRICULUM_MAP: Record<CodeTopic, string[]> = {
  SQL: [
    "SELECT Basics: choose columns, DISTINCT, LIMIT",
    "Filtering Rows: WHERE, BETWEEN, IN, LIKE",
    "Sorting & Aggregations: ORDER BY, COUNT, SUM, AVG",
    "GROUP BY + HAVING",
    "Basic Joins: INNER JOIN on two tables",
    "LEFT JOIN + NULL handling",
    "Subqueries (simple, non-correlated)",
    "Review & mixed practice (no DDL/CTE/temp tables)"
  ],
  DAX: [
    "CALCULATE & Filter Context Basics",
    "Time Intelligence (SAMEPERIODLASTYEAR, DATESYTD, PARALLELPERIOD)",
    "Iterator Functions (SUMX, AVERAGEX, RANKX)",
    "Context Transition & EARLIER vs Variables",
    "Handling Blanks, Error Trapping & DIVIDE",
    "Advanced Filter Modifiers (KEEPFILTERS, USERELATIONSHIP, ALLSELECTED)",
    "Data Lineage, TREATAS & Virtual Relationships",
    "Performance Tuning: Variables & Storage Engine vs Formula Engine"
  ],
  Python: [
    "Pandas/PySpark DataFrames Basics & Selections",
    "Data Cleaning: Handling Nulls, Duplicates, & Type Casting",
    "Data Transformation: GroupBy, Aggregations, Window Spec",
    "Fabric Notebooks: Reading/Writing Delta Tables",
    "Complex Transformations: Explode, Pivot, UDFs",
    "File I/O: Parquet, CSV, JSON parsing in Lakehouse",
    "Data Engineering Logic: Merging/Upserting DataFrames",
    "Orchestration Logic & Exception Handling"
  ]
};

export const generateCodeChallenge = async (
  topic: CodeTopic, 
  level: number, 
  profile: LearningProfile,
  difficultyFeedback?: 'too_hard' | 'too_easy' | null
): Promise<CodeChallenge> => {
  const currentTopic = CURRICULUM_MAP[topic][Math.min(level - 1, CURRICULUM_MAP[topic].length - 1)];

  // Adjust difficulty based on feedback
  let difficultyModifier = '';
  if (difficultyFeedback === 'too_hard') {
    difficultyModifier = `
⚠️ IMPORTANT: The user found the previous challenge TOO DIFFICULT.
Generate a SIMPLER, more GUIDED challenge that:
1. TEACHES the concept first with a brief explanation
2. Provides a STARTER TEMPLATE or partial solution
3. Focuses on ONE concept at a time (not multiple)
4. Uses simple, clear examples
5. Difficulty should be 1-2 out of 5`;
  } else if (difficultyFeedback === 'too_easy') {
    difficultyModifier = `
⚠️ The user found the previous challenge TOO EASY.
Generate a MORE CHALLENGING problem that combines multiple concepts.`;
  }

  try {
    const systemPrompt = "You are an elite Data Engineering & Power BI tutor who adapts to student skill levels. Always respond with valid JSON.";
    
    // Topic-specific instructions
    const topicContext = {
      SQL: `Focus on beginner SQL querying only.
- Allowed: SELECT, WHERE, ORDER BY, LIMIT, GROUP BY, HAVING, basic JOINs, simple subqueries.
- Avoid: CREATE/ALTER, temp tables, CTEs, window functions, stored procedures, DML/DDL.
- Keep problems to 1-2 tables max and simple schemas.`,
      DAX: `IMPORTANT: This is a CODE-WRITING exercise in a text editor, NOT Power BI Desktop.
- User CANNOT interact with Power BI UI (no visuals, slicers, or drag-and-drop)
- Focus ONLY on writing DAX measures/calculated columns
- Tasks should be: "Write a measure that..." or "Create a calculated column that..."
- Do NOT ask user to: place visuals, add slicers, create relationships, or any UI actions
- Assume tables/columns exist and user just needs to write the DAX formula`,
      Python: "Focus on PySpark/Fabric Notebooks. User writes Python code in a text editor."
    };

    const prompt = `The user is an Analytics Engineer learning ${topic}.
      
Topic: ${topic}
Current Learning Level: ${level} out of ${CURRICULUM_MAP[topic].length}
Concept Target: ${currentTopic}

CONTEXT: ${topicContext[topic]}

USER PROFILE:
Background: ${profile.userBackground}
AI Assessment: ${profile.aiAssessment}
Mastered Skills: ${profile.skillsMastered.join(', ') || 'None yet'}
Currently Learning: ${profile.skillsLearning.join(', ')}
${difficultyModifier}

IMPORTANT SKILL MATCHING:
- If the user has mastered SELECT basics, do NOT give a SELECT-only challenge.
- Prefer next-step concepts: filtering (WHERE), aggregations, GROUP BY/HAVING, or a simple JOIN.
- Avoid repeating already-mastered basics.

INSTRUCTION: Generate a SCAFFOLDED learning challenge focused on WRITING CODE.

CHALLENGE STRUCTURE:
1. "scenario" - A real-world context (2-3 sentences). Describe the data model/tables available.
2. "description" - The task broken into CLEAR NUMBERED STEPS. Each step should be on its own line starting with the step number.
3. "hints" - Array of 2-3 helpful hints (syntax examples, concepts to remember)
4. "starterCode" - Example solution code

FORMATTING RULES FOR "description":
- Use numbered steps like: "1. Do this first\\n2. Then do this\\n3. Finally do this"
- Each step should be ONE clear action about WRITING CODE
- Keep steps SHORT and SPECIFIC
- For DAX: Focus on measure/column creation, NOT Power BI UI actions

Return JSON: { 
  "title": string, 
  "scenario": string, 
  "description": string (numbered steps separated by newlines), 
  "expectedOutcome": string,
  "difficulty": number (1-5),
  "hints": string[],
  "starterCode": string | null
}`;

    const data = await generateJSON<Omit<CodeChallenge, 'id'>>(prompt, systemPrompt);
    return {
      ...data,
      id: crypto.randomUUID()
    };
  } catch (error) {
    console.error("OpenAI Challenge Error:", error);
    throw error;
  }
};

export interface EvaluationResult {
  passed: boolean;
  summary: string;
  goodPoints: string[];
  issues: string[];
  correctedCode: string | null;
  nextLevelRecommended: boolean;
  xpEarned: number;
  profileUpdate: Partial<LearningProfile>;
}

export const evaluateCodeSubmission = async (
  topic: CodeTopic, 
  challenge: CodeChallenge, 
  userCode: string,
  _profile: LearningProfile
): Promise<EvaluationResult> => {
  try {
    const systemPrompt = "You are an expert code reviewer. Evaluate solutions fairly and provide constructive feedback. Always respond with valid JSON.";
    const prompt = `Evaluate this ${topic} solution.
      
CHALLENGE: ${challenge.title}
REQUIREMENT: ${challenge.description}
STUDENT SUBMISSION:
${userCode}

EVALUATION RULES:
1. **CASE-INSENSITIVE**: "CALCULATE", "Calculate", "calculate" are ALL VALID. Same for SQL keywords.
2. Focus on LOGIC and CORRECTNESS, not formatting or casing style.
3. Check if the solution achieves the required outcome.

Return a STRUCTURED JSON response:
{
  "passed": boolean,
  "summary": "One sentence summary of the evaluation",
  "goodPoints": ["What they did well - max 2 items"],
  "issues": ["Specific issues found - max 3 items, empty array if passed"],
  "correctedCode": "If failed, provide the CORRECTED code. If passed, null",
  "nextLevelRecommended": boolean,
  "xpEarned": number (0-100),
  "profileUpdate": { "aiAssessment": string, "skillsMastered": [], "skillsLearning": [] }
}`;

    return await generateJSON<EvaluationResult>(prompt, systemPrompt);
  } catch (error) {
    console.error("OpenAI Evaluation Error:", error);
    return {
      passed: false,
      summary: "Evaluation failed. Please try submitting again.",
      goodPoints: [],
      issues: ["Could not evaluate your submission. Please try again."],
      correctedCode: null,
      nextLevelRecommended: false,
      xpEarned: 0,
      profileUpdate: {}
    };
  }
};

export const getWorkoutCoachAdvice = async (
  program: WorkoutProgram, 
  healthContext: string = "No health data available."
): Promise<{ status: string; text: string; type: 'motivation' | 'warning' | 'adjustment' }> => {
  try {
    // Calculate workout stats for AI context
    const completedSessions = program.sessions.filter(s => s.status === 'completed');
    const recentSessions = program.sessions.slice(-14);
    const completedRecent = recentSessions.filter(s => s.status === 'completed');
    const missedRecent = recentSessions.filter(s => s.status === 'scheduled' && new Date(s.date) < new Date());
    
    // Calculate volume trends (if we have completed sessions with data)
    let volumeTrend = 'unknown';
    if (completedSessions.length >= 2) {
      const recentVolume = completedSessions.slice(-3).reduce((acc, s) => 
        acc + s.exercises.reduce((eAcc, ex) => 
          eAcc + ex.sets.reduce((sAcc, set) => sAcc + ((set.weight || 0) * (set.reps || 0)), 0), 0), 0);
      const olderVolume = completedSessions.slice(-6, -3).reduce((acc, s) => 
        acc + s.exercises.reduce((eAcc, ex) => 
          eAcc + ex.sets.reduce((sAcc, set) => sAcc + ((set.weight || 0) * (set.reps || 0)), 0), 0), 0);
      if (recentVolume > olderVolume * 1.1) volumeTrend = 'increasing';
      else if (recentVolume < olderVolume * 0.9) volumeTrend = 'decreasing';
      else volumeTrend = 'stable';
    }

    const systemPrompt = "You are an elite fitness coach who gives specific, actionable advice. Analyze the data and provide ONE clear recommendation. Always respond with valid JSON.";
    const prompt = `Analyze this athlete's training and provide smart coaching:

PROGRAM: ${program.title}
CURRENT MONTH: ${program.currentMonth} of 6
GOAL: ${program.goalText?.substring(0, 200) || 'Belly fat loss + Chest/Shoulder hypertrophy'}

WORKOUT STATS (Last 14 days):
- Completed: ${completedRecent.length} sessions
- Missed: ${missedRecent.length} sessions  
- Volume Trend: ${volumeTrend}
- Total Sessions Ever: ${completedSessions.length}

RECENT SESSIONS:
${recentSessions.slice(-5).map(s => `- ${s.date}: ${s.title} (${s.status})`).join('\n')}

HEALTH/RECOVERY DATA:
${healthContext}

Based on this data, provide ONE specific recommendation. Consider:
1. If recovery is low, suggest deload or lighter session
2. If consistency is dropping, address motivation/scheduling
3. If volume is stagnant, suggest progression strategy
4. If doing well, reinforce and suggest next challenge

Return JSON: { 
  "status": "On Track" | "Needs Attention" | "Great Progress" | "Recovery Needed",
  "text": "Your specific, actionable advice in 2-3 sentences max",
  "type": "motivation" | "warning" | "adjustment"
}`;

    return await generateJSON(prompt, systemPrompt);
  } catch (error) {
    return { status: "Offline", text: "AI Coach is currently offline.", type: "motivation" };
  }
};
