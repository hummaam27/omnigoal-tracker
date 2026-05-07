/**
 * OpenAI Service - Central AI service using GPT-5 mini
 * Replaces Google Gemini with OpenAI's gpt-5-mini model
 */

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const MODEL = "gpt-5-mini";
const API_URL = "https://api.openai.com/v1/chat/completions";

// Token usage tracking
interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  timestamp: string;
  model: string;
}

interface UsageStats {
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  totalCalls: number;
  history: TokenUsage[];
}

// Pricing for gpt-5-mini-2025-08-07 (estimated based on typical OpenAI pricing)
// Update these values based on actual OpenAI pricing
export const MODEL_PRICING = {
  model: MODEL,
  inputPricePerMillion: 0.15,  // $0.15 per 1M input tokens
  outputPricePerMillion: 0.60, // $0.60 per 1M output tokens
  currency: 'USD'
};

const STORAGE_KEY = 'openai_usage_stats';

// Load usage stats from localStorage
export const getUsageStats = (): UsageStats => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error('Failed to load usage stats:', e);
  }
  return {
    totalPromptTokens: 0,
    totalCompletionTokens: 0,
    totalTokens: 0,
    totalCalls: 0,
    history: []
  };
};

// Save usage stats to localStorage
const saveUsageStats = (stats: UsageStats): void => {
  try {
    // Keep only last 100 history entries to avoid storage bloat
    if (stats.history.length > 100) {
      stats.history = stats.history.slice(-100);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch (e) {
    console.error('Failed to save usage stats:', e);
  }
};

// Track token usage from API response
const trackUsage = (usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number }): void => {
  const stats = getUsageStats();
  
  const entry: TokenUsage = {
    promptTokens: usage.prompt_tokens,
    completionTokens: usage.completion_tokens,
    totalTokens: usage.total_tokens,
    timestamp: new Date().toISOString(),
    model: MODEL
  };

  stats.totalPromptTokens += usage.prompt_tokens;
  stats.totalCompletionTokens += usage.completion_tokens;
  stats.totalTokens += usage.total_tokens;
  stats.totalCalls += 1;
  stats.history.push(entry);

  saveUsageStats(stats);
};

// Calculate estimated cost
export const calculateCost = (stats: UsageStats): { inputCost: number; outputCost: number; totalCost: number } => {
  const inputCost = (stats.totalPromptTokens / 1_000_000) * MODEL_PRICING.inputPricePerMillion;
  const outputCost = (stats.totalCompletionTokens / 1_000_000) * MODEL_PRICING.outputPricePerMillion;
  return {
    inputCost,
    outputCost,
    totalCost: inputCost + outputCost
  };
};

// Reset usage stats
export const resetUsageStats = (): void => {
  localStorage.removeItem(STORAGE_KEY);
};

// Main chat completion function
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatCompletionOptions {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormat?: 'text' | 'json_object';
}

export const chatCompletion = async (options: ChatCompletionOptions): Promise<string> => {
  const { messages, responseFormat = 'text' } = options;

  if (!OPENAI_API_KEY) {
    throw new Error('OpenAI API key not configured');
  }

  // GPT-5 family models (gpt-5, gpt-5-mini, gpt-5-nano) do NOT support:
  // - temperature (only default value of 1 is allowed)
  // - top_p
  // - logprobs
  // - max_tokens (use max_output_tokens instead if needed)
  // See: https://platform.openai.com/docs/guides/gpt-5
  const body: any = {
    model: MODEL,
    messages,
  };

  if (responseFormat === 'json_object') {
    body.response_format = { type: 'json_object' };
  }

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENAI_API_KEY}`
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(`OpenAI API error: ${response.status} - ${error.error?.message || 'Unknown error'}`);
  }

  const data = await response.json();

  // Track usage
  if (data.usage) {
    trackUsage(data.usage);
  }

  return data.choices?.[0]?.message?.content || '';
};

// Convenience function for JSON responses
export const chatCompletionJSON = async <T = any>(options: Omit<ChatCompletionOptions, 'responseFormat'>): Promise<T> => {
  const response = await chatCompletion({ ...options, responseFormat: 'json_object' });
  try {
    return JSON.parse(response);
  } catch (e) {
    console.error('Failed to parse JSON response:', response);
    throw new Error('Invalid JSON response from OpenAI');
  }
};

// Simple text completion helper
export const generateText = async (prompt: string, systemPrompt?: string): Promise<string> => {
  const messages: ChatMessage[] = [];
  
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }
  
  messages.push({ role: 'user', content: prompt });
  
  return chatCompletion({ messages });
};

// JSON completion helper
export const generateJSON = async <T = any>(prompt: string, systemPrompt?: string): Promise<T> => {
  const messages: ChatMessage[] = [];
  
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }
  
  messages.push({ role: 'user', content: prompt });
  
  return chatCompletionJSON<T>({ messages });
};
