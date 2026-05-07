import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Sun, 
  Moon, 
  CloudSun,
  TrendingUp, 
  TrendingDown, 
  Minus,
  AlertTriangle,
  Lightbulb,
  Trophy,
  Target,
  Activity,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  MessageSquare,
  Send,
  Zap,
  Brain,
  Calendar,
  CheckCircle2,
  Clock,
  Dumbbell,
  BookOpen,
  FolderKanban,
  Code2,
  Heart
} from 'lucide-react';
import { AppData, HealthTimeseriesRow, DerivedDailyData } from '../types';
import { 
  generateDailyBriefing, 
  generateSmartGoalSuggestions,
  getContextualAdvice,
  DailyBriefing,
  AIInsight,
  SmartGoalSuggestion
} from '../services/aiCoach';

interface AIBriefingProps {
  data: AppData;
  healthTimeseries: HealthTimeseriesRow[];
  derivedData: DerivedDailyData[];
}

export const AIBriefing: React.FC<AIBriefingProps> = ({ data, healthTimeseries, derivedData }) => {
  const [briefing, setBriefing] = useState<DailyBriefing | null>(null);
  const [goalSuggestions, setGoalSuggestions] = useState<SmartGoalSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingGoals, setIsLoadingGoals] = useState(false);
  const [activeTab, setActiveTab] = useState<'briefing' | 'goals' | 'chat'>('briefing');
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'ai'; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const loadBriefing = async () => {
    setIsLoading(true);
    try {
      const result = await generateDailyBriefing(data, healthTimeseries, derivedData);
      setBriefing(result);
      setLastRefresh(new Date());
    } catch (error) {
      console.error('Failed to load briefing:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadGoalSuggestions = async () => {
    setIsLoadingGoals(true);
    try {
      const suggestions = await generateSmartGoalSuggestions(data, healthTimeseries, derivedData);
      setGoalSuggestions(suggestions);
    } catch (error) {
      console.error('Failed to load goal suggestions:', error);
    } finally {
      setIsLoadingGoals(false);
    }
  };

  const handleChatSubmit = async () => {
    if (!chatInput.trim() || isChatLoading) return;

    const userMessage = chatInput.trim();
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsChatLoading(true);

    try {
      const response = await getContextualAdvice(userMessage, data, healthTimeseries, derivedData);
      setChatMessages(prev => [...prev, { role: 'ai', content: response }]);
    } catch (error) {
      setChatMessages(prev => [...prev, { role: 'ai', content: 'Sorry, I encountered an error. Please try again.' }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  useEffect(() => {
    loadBriefing();
  }, []);

  const getTimeIcon = () => {
    const hour = new Date().getHours();
    if (hour < 12) return <Sun className="text-amber-500" size={24} />;
    if (hour < 17) return <CloudSun className="text-orange-500" size={24} />;
    return <Moon className="text-indigo-500" size={24} />;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'excellent': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'good': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'moderate': return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'needs_attention': return 'bg-red-100 text-red-700 border-red-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getInsightIcon = (type: AIInsight['type']) => {
    switch (type) {
      case 'warning': return <AlertTriangle className="text-amber-500" size={18} />;
      case 'opportunity': return <Lightbulb className="text-blue-500" size={18} />;
      case 'achievement': return <Trophy className="text-emerald-500" size={18} />;
      case 'recommendation': return <Target className="text-violet-500" size={18} />;
      case 'pattern': return <Activity className="text-cyan-500" size={18} />;
      default: return <Sparkles className="text-slate-500" size={18} />;
    }
  };

  const getInsightBg = (type: AIInsight['type']) => {
    switch (type) {
      case 'warning': return 'bg-amber-50 border-amber-200';
      case 'opportunity': return 'bg-blue-50 border-blue-200';
      case 'achievement': return 'bg-emerald-50 border-emerald-200';
      case 'recommendation': return 'bg-violet-50 border-violet-200';
      case 'pattern': return 'bg-cyan-50 border-cyan-200';
      default: return 'bg-slate-50 border-slate-200';
    }
  };

  const getTrendIcon = (trend: 'up' | 'down' | 'stable') => {
    switch (trend) {
      case 'up': return <TrendingUp className="text-emerald-500" size={16} />;
      case 'down': return <TrendingDown className="text-red-500" size={16} />;
      case 'stable': return <Minus className="text-slate-400" size={16} />;
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'health': return <Heart size={16} />;
      case 'fitness': return <Dumbbell size={16} />;
      case 'learning': return <BookOpen size={16} />;
      case 'projects': return <FolderKanban size={16} />;
      case 'code': return <Code2 size={16} />;
      default: return <Sparkles size={16} />;
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return 'bg-emerald-100 text-emerald-700';
      case 'moderate': return 'bg-amber-100 text-amber-700';
      case 'challenging': return 'bg-red-100 text-red-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="bg-gradient-to-br from-violet-50 via-white to-blue-50 rounded-3xl border border-violet-100 shadow-lg overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-violet-600 to-indigo-600 p-6 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
              <Brain size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black">AI Coach</h2>
              <p className="text-violet-200 text-sm">Your personal performance assistant</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="p-2 bg-white/20 rounded-xl hover:bg-white/30 transition-all"
              title={isCollapsed ? "Expand" : "Collapse"}
            >
              {isCollapsed ? <ChevronDown size={18} /> : <ChevronDown size={18} className="rotate-180" />}
            </button>
            {lastRefresh && !isCollapsed && (
              <span className="text-xs text-violet-200">
                Updated {lastRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            {!isCollapsed && (
              <button
                onClick={loadBriefing}
                disabled={isLoading}
                className="p-2 bg-white/20 rounded-xl hover:bg-white/30 transition-all disabled:opacity-50"
              >
                <RefreshCw size={18} className={isLoading ? 'animate-spin' : ''} />
              </button>
            )}
          </div>
        </div>

        {/* Tabs - Hidden when collapsed */}
        {!isCollapsed && (
          <div className="flex gap-2 mt-4">
            {[
              { id: 'briefing', label: 'Daily Briefing', icon: Calendar },
              { id: 'goals', label: 'Smart Goals', icon: Target },
              { id: 'chat', label: 'Ask Coach', icon: MessageSquare }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id as any);
                  if (tab.id === 'goals' && goalSuggestions.length === 0) {
                    loadGoalSuggestions();
                  }
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                  activeTab === tab.id 
                    ? 'bg-white text-violet-600' 
                    : 'bg-white/20 text-white hover:bg-white/30'
                }`}
              >
                <tab.icon size={16} />
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Content - Hidden when collapsed */}
      {!isCollapsed && (
        <div className="p-6">
        {/* Daily Briefing Tab */}
        {activeTab === 'briefing' && (
          <div className="space-y-6">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-12">
                <div className="relative">
                  <div className="w-16 h-16 border-4 border-violet-200 rounded-full animate-pulse" />
                  <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-violet-500 animate-bounce" size={24} />
                </div>
                <p className="mt-4 text-slate-500 font-medium">Analyzing your data...</p>
              </div>
            ) : briefing ? (
              <>
                {/* Greeting & Status */}
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-gradient-to-br from-amber-100 to-orange-100 rounded-2xl">
                    {getTimeIcon()}
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-black text-slate-800">{briefing.greeting}</h3>
                    <div className="flex items-center gap-3 mt-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getStatusColor(briefing.overallStatus)}`}>
                        {briefing.overallStatus.replace('_', ' ').toUpperCase()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Today's Focus */}
                <div className="bg-gradient-to-r from-violet-100 to-indigo-100 p-4 rounded-2xl border border-violet-200">
                  <div className="flex items-center gap-2 mb-2">
                    <Zap className="text-violet-600" size={18} />
                    <span className="text-xs font-black text-violet-600 uppercase tracking-wider">Today's Focus</span>
                  </div>
                  <p className="text-slate-700 font-medium">{briefing.todaysFocus}</p>
                </div>

                {/* Insights */}
                {briefing.insights.length > 0 && (
                  <div>
                    <h4 className="text-sm font-black text-slate-600 uppercase tracking-wider mb-3">Insights</h4>
                    <div className="space-y-3">
                      {briefing.insights.map((insight: AIInsight, idx: number) => (
                        <div 
                          key={insight.id || idx} 
                          className={`p-4 rounded-2xl border ${getInsightBg(insight.type)}`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="mt-0.5">{getInsightIcon(insight.type)}</div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-bold text-slate-800">{insight.title}</span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  insight.priority === 'high' ? 'bg-red-100 text-red-600' :
                                  insight.priority === 'medium' ? 'bg-amber-100 text-amber-600' :
                                  'bg-slate-100 text-slate-600'
                                }`}>
                                  {insight.priority}
                                </span>
                              </div>
                              <p className="text-sm text-slate-600">{insight.message}</p>
                              {insight.actionable && (
                                <div className="mt-2 flex items-center gap-2 text-sm font-medium text-violet-600">
                                  <ChevronRight size={14} />
                                  {insight.actionable}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Scheduled Items */}
                {briefing.scheduledItems.length > 0 && (
                  <div>
                    <h4 className="text-sm font-black text-slate-600 uppercase tracking-wider mb-3">Today's Schedule</h4>
                    <div className="grid gap-3">
                      {briefing.scheduledItems.map((item: { type: string; title: string; recommendation: string }, idx: number) => (
                        <div key={idx} className="flex items-center gap-4 p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
                          <div className={`p-2 rounded-xl ${
                            item.type === 'workout' ? 'bg-emerald-100 text-emerald-600' :
                            item.type === 'learning' ? 'bg-blue-100 text-blue-600' :
                            'bg-violet-100 text-violet-600'
                          }`}>
                            {item.type === 'workout' ? <Dumbbell size={18} /> :
                             item.type === 'learning' ? <BookOpen size={18} /> :
                             <FolderKanban size={18} />}
                          </div>
                          <div className="flex-1">
                            <p className="font-bold text-slate-800">{item.title}</p>
                            <p className="text-sm text-slate-500">{item.recommendation}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Weekly Progress */}
                {briefing.weeklyProgress.length > 0 && (
                  <div>
                    <h4 className="text-sm font-black text-slate-600 uppercase tracking-wider mb-3">Weekly Trends</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {briefing.weeklyProgress.map((progress: { area: string; trend: 'up' | 'down' | 'stable'; summary: string }, idx: number) => (
                        <div key={idx} className="p-3 bg-white rounded-xl border border-slate-200">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-slate-500 uppercase">{progress.area}</span>
                            {getTrendIcon(progress.trend)}
                          </div>
                          <p className="text-xs text-slate-600">{progress.summary}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Motivational Note */}
                <div className="bg-gradient-to-r from-emerald-50 to-teal-50 p-4 rounded-2xl border border-emerald-200">
                  <div className="flex items-center gap-2">
                    <Sparkles className="text-emerald-500" size={18} />
                    <p className="text-slate-700 font-medium italic">{briefing.motivationalNote}</p>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-center py-12">
                <p className="text-slate-500">Unable to load briefing. Please try again.</p>
                <button
                  onClick={loadBriefing}
                  className="mt-4 px-4 py-2 bg-violet-600 text-white rounded-xl font-bold hover:bg-violet-700 transition-colors"
                >
                  Retry
                </button>
              </div>
            )}
          </div>
        )}

        {/* Smart Goals Tab */}
        {activeTab === 'goals' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-800">AI-Suggested Goals</h3>
                <p className="text-sm text-slate-500">Based on your progress and patterns</p>
              </div>
              <button
                onClick={loadGoalSuggestions}
                disabled={isLoadingGoals}
                className="flex items-center gap-2 px-4 py-2 bg-violet-100 text-violet-600 rounded-xl font-bold hover:bg-violet-200 transition-colors disabled:opacity-50"
              >
                <RefreshCw size={16} className={isLoadingGoals ? 'animate-spin' : ''} />
                Refresh
              </button>
            </div>

            {isLoadingGoals ? (
              <div className="flex flex-col items-center justify-center py-12">
                <div className="relative">
                  <div className="w-16 h-16 border-4 border-violet-200 rounded-full animate-pulse" />
                  <Target className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-violet-500 animate-bounce" size={24} />
                </div>
                <p className="mt-4 text-slate-500 font-medium">Generating personalized goals...</p>
              </div>
            ) : goalSuggestions.length > 0 ? (
              <div className="space-y-4">
                {goalSuggestions.map((goal, idx) => (
                  <div key={idx} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-start gap-4">
                      <div className={`p-2 rounded-xl ${
                        goal.category === 'health' ? 'bg-red-100 text-red-600' :
                        goal.category === 'fitness' ? 'bg-emerald-100 text-emerald-600' :
                        goal.category === 'learning' ? 'bg-blue-100 text-blue-600' :
                        goal.category === 'projects' ? 'bg-violet-100 text-violet-600' :
                        'bg-amber-100 text-amber-600'
                      }`}>
                        {getCategoryIcon(goal.category)}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-bold text-slate-800">{goal.title}</h4>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${getDifficultyColor(goal.difficulty)}`}>
                            {goal.difficulty}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 mb-3">{goal.description}</p>
                        
                        <div className="bg-slate-50 p-3 rounded-xl mb-3">
                          <p className="text-xs font-bold text-slate-500 uppercase mb-1">Why this goal?</p>
                          <p className="text-sm text-slate-600">{goal.rationale}</p>
                        </div>

                        <div className="flex items-center gap-4 text-xs text-slate-500">
                          <div className="flex items-center gap-1">
                            <Clock size={12} />
                            {goal.timeframe}
                          </div>
                          <div className="flex items-center gap-1">
                            <CheckCircle2 size={12} />
                            {goal.milestones.length} milestones
                          </div>
                        </div>

                        {goal.milestones.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-slate-100">
                            <p className="text-xs font-bold text-slate-500 uppercase mb-2">Milestones</p>
                            <div className="space-y-1">
                              {goal.milestones.slice(0, 3).map((milestone: string, mIdx: number) => (
                                <div key={mIdx} className="flex items-center gap-2 text-sm text-slate-600">
                                  <div className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                                  {milestone}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Target className="mx-auto text-slate-300 mb-4" size={48} />
                <p className="text-slate-500">No goal suggestions yet.</p>
                <button
                  onClick={loadGoalSuggestions}
                  className="mt-4 px-4 py-2 bg-violet-600 text-white rounded-xl font-bold hover:bg-violet-700 transition-colors"
                >
                  Generate Goals
                </button>
              </div>
            )}
          </div>
        )}

        {/* Chat Tab */}
        {activeTab === 'chat' && (
          <div className="space-y-4">
            <div className="bg-violet-50 p-4 rounded-2xl border border-violet-200">
              <p className="text-sm text-violet-700">
                <strong>Ask me anything!</strong> I have access to all your health, fitness, learning, and project data. 
                Ask for advice, analysis, or recommendations.
              </p>
            </div>

            {/* Chat Messages */}
            <div className="h-80 overflow-y-auto space-y-3 p-2">
              {chatMessages.length === 0 ? (
                <div className="text-center py-8">
                  <MessageSquare className="mx-auto text-slate-300 mb-3" size={40} />
                  <p className="text-slate-400 text-sm">Start a conversation with your AI coach</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {[
                      "How's my recovery looking?",
                      "What should I focus on this week?",
                      "Am I overtraining?",
                      "How can I improve my sleep?"
                    ].map((suggestion, idx) => (
                      <button
                        key={idx}
                        onClick={() => setChatInput(suggestion)}
                        className="px-3 py-1.5 bg-white border border-slate-200 rounded-full text-xs text-slate-600 hover:bg-violet-50 hover:border-violet-200 transition-colors"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                chatMessages.map((msg, idx) => (
                  <div 
                    key={idx} 
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[80%] p-3 rounded-2xl ${
                      msg.role === 'user' 
                        ? 'bg-violet-600 text-white rounded-br-md' 
                        : 'bg-white border border-slate-200 text-slate-700 rounded-bl-md'
                    }`}>
                      <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  </div>
                ))
              )}
              {isChatLoading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-slate-200 p-3 rounded-2xl rounded-bl-md">
                    <div className="flex gap-1">
                      <div className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Chat Input */}
            <div className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleChatSubmit()}
                placeholder="Ask your AI coach..."
                className="flex-1 px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
              />
              <button
                onClick={handleChatSubmit}
                disabled={!chatInput.trim() || isChatLoading}
                className="px-4 py-3 bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send size={18} />
              </button>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
};

export default AIBriefing;
