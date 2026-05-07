import { CodeProgress, CodeTopic } from "../types";
import { generateJSON } from "./openaiService";

/**
 * AI-Powered Learning Path Generator for CodeMaster
 * Creates personalized learning paths based on user's background, progress, and goals
 */

export interface LearningPathStep {
  id: string;
  topic: string;
  title: string;
  description: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  estimatedMinutes: number;
  prerequisites: string[];
  skills: string[];
  resources?: string[];
}

export interface LearningPath {
  id: string;
  language: CodeTopic;
  title: string;
  description: string;
  totalSteps: number;
  estimatedHours: number;
  currentStep: number;
  steps: LearningPathStep[];
  createdAt: string;
  updatedAt: string;
}

export interface SkillAssessment {
  language: CodeTopic;
  currentLevel: number;
  strengths: string[];
  weaknesses: string[];
  recommendedFocus: string[];
  estimatedTimeToNextLevel: string;
}

// ============================================================================
// LEARNING PATH GENERATION
// ============================================================================

export const generateLearningPath = async (
  language: CodeTopic,
  codeProgress: CodeProgress,
  targetLevel: number = 10
): Promise<LearningPath> => {
  const currentProgress = language === 'SQL' ? codeProgress.sql :
                          language === 'DAX' ? codeProgress.dax : codeProgress.python;
  
  const recentHistory = codeProgress.history
    .filter(h => h.topic === language)
    .slice(-10);
  
  const passRate = recentHistory.length > 0 
    ? recentHistory.filter(h => h.result === 'pass').length / recentHistory.length 
    : 0;

  try {
    const systemPrompt = "You are an expert coding instructor. Generate personalized learning paths. Always respond with valid JSON.";
    const prompt = `Generate a personalized learning path for ${language}.

USER PROFILE:
- Current Level: ${currentProgress.level}
- Current XP: ${currentProgress.xp}
- Current Topic: ${currentProgress.currentTopic}
- Target Level: ${targetLevel}
- Recent Pass Rate: ${(passRate * 100).toFixed(0)}%
- Background: ${codeProgress.profile.userBackground}
- Skills Mastered: ${codeProgress.profile.skillsMastered.join(', ') || 'None yet'}
- Currently Learning: ${codeProgress.profile.skillsLearning.join(', ') || 'N/A'}

RECENT CHALLENGE HISTORY:
${recentHistory.map(h => `- ${h.title}: ${h.result}`).join('\n') || 'No recent challenges'}

Generate a structured learning path with 8-12 steps that will take the user from their current level to the target level. Each step should build on previous knowledge and include practical exercises.

For ${language}, focus on:
${language === 'SQL' ? '- Window functions, CTEs, query optimization, complex joins, subqueries, indexing strategies' : ''}
${language === 'DAX' ? '- CALCULATE, filter context, row context, time intelligence, iterators, advanced measures' : ''}
${language === 'Python' ? '- PySpark, pandas, data manipulation, ETL patterns, performance optimization, testing' : ''}

Return JSON with this structure:
{
  "title": "string",
  "description": "string",
  "steps": [{
    "topic": "string",
    "title": "string",
    "description": "string",
    "difficulty": number (1-5),
    "estimatedMinutes": number,
    "prerequisites": ["string"],
    "skills": ["string"],
    "resources": ["string"]
  }]
}`;

    const result = await generateJSON<{ title: string; description: string; steps: any[] }>(prompt, systemPrompt);
    
    const steps: LearningPathStep[] = (result.steps || []).map((step: any) => ({
      id: crypto.randomUUID(),
      topic: step.topic,
      title: step.title,
      description: step.description,
      difficulty: Math.min(5, Math.max(1, step.difficulty || 1)) as 1 | 2 | 3 | 4 | 5,
      estimatedMinutes: step.estimatedMinutes || 30,
      prerequisites: step.prerequisites || [],
      skills: step.skills || [],
      resources: step.resources
    }));

    const totalMinutes = steps.reduce((acc, s) => acc + s.estimatedMinutes, 0);

    return {
      id: crypto.randomUUID(),
      language,
      title: result.title || `${language} Mastery Path`,
      description: result.description || `A personalized learning path for ${language}`,
      totalSteps: steps.length,
      estimatedHours: Math.round(totalMinutes / 60 * 10) / 10,
      currentStep: 0,
      steps,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  } catch (error) {
    console.error('Learning path generation error:', error);
    throw error;
  }
};

// ============================================================================
// SKILL ASSESSMENT
// ============================================================================

export const assessSkills = async (
  language: CodeTopic,
  codeProgress: CodeProgress
): Promise<SkillAssessment> => {
  const currentProgress = language === 'SQL' ? codeProgress.sql :
                          language === 'DAX' ? codeProgress.dax : codeProgress.python;
  
  const languageHistory = codeProgress.history.filter(h => h.topic === language);
  const passedChallenges = languageHistory.filter(h => h.result === 'pass');
  const failedChallenges = languageHistory.filter(h => h.result === 'fail');

  try {
    const systemPrompt = "You are a coding skills assessor. Provide honest, constructive assessments. Always respond with valid JSON.";
    const prompt = `Assess the user's ${language} skills based on their challenge history.

CURRENT STATUS:
- Level: ${currentProgress.level}
- XP: ${currentProgress.xp}
- Current Topic: ${currentProgress.currentTopic}

PASSED CHALLENGES (${passedChallenges.length}):
${passedChallenges.slice(-10).map(h => `- ${h.title}`).join('\n') || 'None'}

FAILED CHALLENGES (${failedChallenges.length}):
${failedChallenges.slice(-10).map(h => `- ${h.title}`).join('\n') || 'None'}

USER BACKGROUND:
${codeProgress.profile.userBackground}

Provide an honest assessment of their strengths, weaknesses, and what they should focus on next.

Return JSON: { "strengths": ["string"], "weaknesses": ["string"], "recommendedFocus": ["string"], "estimatedTimeToNextLevel": "string" }`;

    const result = await generateJSON<{
      strengths: string[];
      weaknesses: string[];
      recommendedFocus: string[];
      estimatedTimeToNextLevel: string;
    }>(prompt, systemPrompt);

    return {
      language,
      currentLevel: currentProgress.level,
      strengths: result.strengths || [],
      weaknesses: result.weaknesses || [],
      recommendedFocus: result.recommendedFocus || [],
      estimatedTimeToNextLevel: result.estimatedTimeToNextLevel || 'Unknown'
    };
  } catch (error) {
    console.error('Skill assessment error:', error);
    return {
      language,
      currentLevel: currentProgress.level,
      strengths: ['Consistent practice'],
      weaknesses: ['Need more data to assess'],
      recommendedFocus: ['Continue with current topic'],
      estimatedTimeToNextLevel: 'Complete more challenges for accurate estimate'
    };
  }
};

// ============================================================================
// ADAPTIVE DIFFICULTY
// ============================================================================

export const getRecommendedDifficulty = (codeProgress: CodeProgress, language: CodeTopic): number => {
  const recentHistory = codeProgress.history
    .filter(h => h.topic === language)
    .slice(-5);

  if (recentHistory.length === 0) return 1;

  const passRate = recentHistory.filter(h => h.result === 'pass').length / recentHistory.length;

  // Adaptive difficulty based on recent performance
  if (passRate >= 0.8) return Math.min(5, 3); // Increase difficulty
  if (passRate >= 0.6) return 2; // Maintain current
  if (passRate >= 0.4) return 2; // Slight decrease
  return 1; // Significant decrease
};

// ============================================================================
// TOPIC RECOMMENDATIONS
// ============================================================================

export const getNextTopicRecommendation = async (
  language: CodeTopic,
  codeProgress: CodeProgress
): Promise<{ topic: string; reason: string }> => {
  const currentProgress = language === 'SQL' ? codeProgress.sql :
                          language === 'DAX' ? codeProgress.dax : codeProgress.python;

  try {
    const prompt = `Based on the user's progress in ${language}, recommend the next topic to study.

Current Topic: ${currentProgress.currentTopic}
Level: ${currentProgress.level}
XP: ${currentProgress.xp}
Skills Mastered: ${codeProgress.profile.skillsMastered.join(', ') || 'None'}

Recommend a single topic that would be the best next step in their learning journey. Explain why.

Return JSON: { "topic": "string", "reason": "string" }`;

    return await generateJSON<{ topic: string; reason: string }>(prompt, "You are a coding curriculum expert. Always respond with valid JSON.");
  } catch (error) {
    return {
      topic: currentProgress.currentTopic,
      reason: 'Continue building expertise in your current area'
    };
  }
};
