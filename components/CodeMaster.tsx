
import React, { useState, useEffect } from 'react';
import { CodeProgress, CodeTopic, CodeChallenge, AppData, LearningProfile } from '../types';
import { generateCodeChallenge, evaluateCodeSubmission } from '../services/geminiService';
import { Code, Brain, Sparkles, Send, CheckCircle2, XCircle, Trophy, History, RefreshCcw, ChevronRight, Terminal, UserCircle, Edit3, ShieldCheck, BarChart2, Database } from 'lucide-react';

interface CodeMasterProps {
  data: AppData;
  setData: React.Dispatch<React.SetStateAction<AppData>>;
}

const DEFAULT_PROFILE: LearningProfile = {
  userBackground: "Analytics Engineer & Power BI Developer transitioning to Backend Building in Microsoft Fabric. Knows basic SQL querying. Wants to learn DDL/DML, Temp Tables, Window Functions, Advanced DAX (Context Transition), and PySpark/Data Engineering.",
  aiAssessment: "Initial assessment pending. Complete your first challenge to activate AI tracking.",
  skillsMastered: [],
  skillsLearning: ["Window Functions", "Context Transition", "Data Engineering Basics"],
  lastUpdated: new Date().toISOString()
};

const CHALLENGE_STORAGE_KEY = 'codemaster_sessions';

interface FeedbackState {
  passed: boolean;
  summary: string;
  goodPoints: string[];
  issues: string[];
  correctedCode: string | null;
}

interface TopicSession {
  challenge: CodeChallenge | null;
  userCode: string;
  feedback: FeedbackState | null;
}

interface AllSessions {
  currentTopic: CodeTopic;
  SQL: TopicSession;
  DAX: TopicSession;
  Python: TopicSession;
}

const DEFAULT_TOPIC_SESSION: TopicSession = {
  challenge: null,
  userCode: '',
  feedback: null
};

const loadSessions = (): AllSessions => {
  try {
    const stored = localStorage.getItem(CHALLENGE_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Validate structure - if old format, clear and return default
      if (!parsed.SQL || !parsed.DAX || !parsed.Python) {
        localStorage.removeItem(CHALLENGE_STORAGE_KEY);
        return {
          currentTopic: 'SQL',
          SQL: { ...DEFAULT_TOPIC_SESSION },
          DAX: { ...DEFAULT_TOPIC_SESSION },
          Python: { ...DEFAULT_TOPIC_SESSION }
        };
      }
      // Migrate old feedback format if needed
      ['SQL', 'DAX', 'Python'].forEach(t => {
        const session = parsed[t];
        if (session?.feedback && 'text' in session.feedback) {
          // Old format - clear it
          session.feedback = null;
        }
      });
      return parsed;
    }
  } catch (e) {
    console.error('Failed to load sessions:', e);
    localStorage.removeItem(CHALLENGE_STORAGE_KEY);
  }
  return {
    currentTopic: 'SQL',
    SQL: { ...DEFAULT_TOPIC_SESSION },
    DAX: { ...DEFAULT_TOPIC_SESSION },
    Python: { ...DEFAULT_TOPIC_SESSION }
  };
};

const saveSessions = (sessions: AllSessions): void => {
  try {
    localStorage.setItem(CHALLENGE_STORAGE_KEY, JSON.stringify(sessions));
  } catch (e) {
    console.error('Failed to save sessions:', e);
  }
};

export const CodeMaster: React.FC<CodeMasterProps> = ({ data, setData }) => {
  // Load all persisted sessions on mount
  const [sessions, setSessions] = useState<AllSessions>(loadSessions);
  
  const [topic, setTopicState] = useState<CodeTopic>(sessions.currentTopic);
  const [challenge, setChallenge] = useState<CodeChallenge | null>(sessions[topic].challenge);
  const [userCode, setUserCode] = useState(sessions[topic].userCode);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(sessions[topic].feedback);
  const [showFeedback, setShowFeedback] = useState(!!sessions[topic].feedback);
  const [view, setView] = useState<'arena' | 'history' | 'profile'>('arena');
  
  const [editBackground, setEditBackground] = useState(false);
  const [tempBackground, setTempBackground] = useState('');

  // Custom setTopic that saves current state and loads new topic's state
  const setTopic = (newTopic: CodeTopic) => {
    if (newTopic === topic) return;
    
    // Save current topic's state
    setSessions(prev => {
      const updated = {
        ...prev,
        currentTopic: newTopic,
        [topic]: { challenge, userCode, feedback }
      };
      saveSessions(updated);
      return updated;
    });
    
    // Load new topic's state
    const newSession = sessions[newTopic];
    setChallenge(newSession.challenge);
    setUserCode(newSession.userCode);
    setFeedback(newSession.feedback);
    setShowFeedback(!!newSession.feedback);
    setTopicState(newTopic);
  };

  // Persist current topic's session state whenever it changes
  useEffect(() => {
    setSessions(prev => {
      const updated = {
        ...prev,
        currentTopic: topic,
        [topic]: { challenge, userCode, feedback }
      };
      saveSessions(updated);
      return updated;
    });
  }, [topic, challenge, userCode, feedback]);

  // Initialize CodeMaster data ensuring all 3 tracks exist
  useEffect(() => {
    const hasDax = data.codeMaster?.dax;
    const hasPython = data.codeMaster?.python;
    const hasSql = data.codeMaster?.sql;

    if (!data.codeMaster || !hasDax || !hasPython || !hasSql) {
      setData(prev => ({
        ...prev,
        codeMaster: {
          sql: prev.codeMaster?.sql || { level: 1, xp: 0, currentTopic: 'Window Functions' },
          dax: prev.codeMaster?.dax || { level: 1, xp: 0, currentTopic: 'CALCULATE Basics' },
          python: prev.codeMaster?.python || { level: 1, xp: 0, currentTopic: 'PySpark Basics' },
          profile: prev.codeMaster?.profile || DEFAULT_PROFILE,
          history: prev.codeMaster?.history || []
        }
      }));
    } else if (data.codeMaster) {
        setTempBackground(data.codeMaster.profile.userBackground);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.codeMaster?.sql, data.codeMaster?.dax, data.codeMaster?.python]);

  const progress = data.codeMaster || { 
    sql: { level: 1, xp: 0, currentTopic: '' }, 
    dax: { level: 1, xp: 0, currentTopic: '' }, 
    python: { level: 1, xp: 0, currentTopic: '' }, 
    profile: DEFAULT_PROFILE,
    history: [] 
  };
  
  let currentLevel = 1;
  let currentXp = 0;
  if (topic === 'SQL') { currentLevel = progress.sql.level; currentXp = progress.sql.xp; }
  else if (topic === 'DAX') { currentLevel = progress.dax.level; currentXp = progress.dax.xp; }
  else { currentLevel = progress.python.level; currentXp = progress.python.xp; }

  // Track which hints have been revealed
  const [revealedHints, setRevealedHints] = useState<number>(0);
  const [showAnswer, setShowAnswer] = useState(false);

  const handleGetChallenge = async (difficultyFeedback?: 'too_hard' | 'too_easy' | null) => {
    setIsGenerating(true);
    setFeedback(null);
    setUserCode('');
    setRevealedHints(0);
    setShowAnswer(false);
    try {
      const newChallenge = await generateCodeChallenge(topic, currentLevel, progress.profile, difficultyFeedback);
      setChallenge(newChallenge);
      // Don't auto-fill starter code - let user attempt first
    } catch (e) {
      alert("Failed to connect to the Code Master tutor.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRevealNextHint = () => {
    if (challenge?.hints && revealedHints < challenge.hints.length) {
      setRevealedHints(prev => prev + 1);
    }
  };

  const handleRevealAnswer = () => {
    setShowAnswer(true);
  };

  const handleTooHard = () => handleGetChallenge('too_hard');
  const handleTooEasy = () => handleGetChallenge('too_easy');

  // Clear current topic's session when challenge is completed successfully
  const clearSession = () => {
    setSessions(prev => {
      const updated = {
        ...prev,
        [topic]: { ...DEFAULT_TOPIC_SESSION }
      };
      saveSessions(updated);
      return updated;
    });
  };

  const handleSubmit = async () => {
    if (!challenge || !userCode.trim()) return;
    setIsSubmitting(true);
    try {
      const result = await evaluateCodeSubmission(topic, challenge, userCode, progress.profile);
      setFeedback({
        passed: result.passed,
        summary: result.summary,
        goodPoints: result.goodPoints || [],
        issues: result.issues || [],
        correctedCode: result.correctedCode
      });
      setShowFeedback(true);

      setData(prev => {
        const cm = { ...prev.codeMaster! };
        const track = topic === 'SQL' ? cm.sql : topic === 'DAX' ? cm.dax : cm.python;

        if (result.passed) {
          track.xp += result.xpEarned;
          if (result.nextLevelRecommended) {
            track.level += 1;
          }
          // Clear session on success so user can start fresh
          clearSession();
        }

        // Update Profile
        cm.profile = {
          ...cm.profile,
          ...result.profileUpdate,
          lastUpdated: new Date().toISOString()
        };

        cm.history = [{
          id: crypto.randomUUID(),
          topic: topic,
          title: challenge.title,
          result: (result.passed ? 'pass' : 'fail') as 'pass' | 'fail',
          feedback: result.summary,
          date: new Date().toISOString()
        }, ...cm.history].slice(0, 50);

        return { ...prev, codeMaster: cm };
      });
    } catch (e) {
      alert("Submission error.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateBackground = () => {
      setData(prev => ({
          ...prev,
          codeMaster: {
              ...prev.codeMaster!,
              profile: { ...prev.codeMaster!.profile, userBackground: tempBackground }
          }
      }));
      setEditBackground(false);
  };

  return (
    <div className="h-full flex flex-col bg-[#FFF8F0] text-slate-700 overflow-hidden">
      {/* Header */}
      <div className="p-4 md:p-8 pb-4 shrink-0 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-black flex items-center gap-3 text-slate-800">
            <Code className="text-slate-900" size={28} />
            Data Engineering & BI
          </h2>
          <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest flex items-center gap-2">
            Level {currentLevel} {topic} 
            <ChevronRight size={12} /> XP {currentXp}
          </p>
        </div>

        <div className="flex bg-white p-1.5 rounded-2xl border border-stone-200 shadow-sm self-stretch md:self-auto">
          <button 
            onClick={() => setView('arena')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${view === 'arena' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
          >
            <Brain size={16} /> Arena
          </button>
          <button 
            onClick={() => setView('profile')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${view === 'profile' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
          >
            <UserCircle size={16} /> Learning Profile
          </button>
          <div className="w-px bg-stone-100 mx-2"></div>
          <button 
            onClick={() => setView('history')}
            className={`p-2 rounded-xl transition-all ${view === 'history' ? 'bg-slate-100 text-slate-900' : 'text-slate-300 hover:text-slate-500'}`}
          >
            <History size={18} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-8 pt-0">
        {view === 'history' && <HistoryView history={progress.history} />}
        
        {view === 'profile' && (
          <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
             {/* Profile Header */}
             <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-[40px] p-8 md:p-12 text-white shadow-2xl relative overflow-hidden">
                <div className="relative z-10">
                   <div className="flex items-center gap-3 opacity-60 uppercase tracking-[0.2em] font-black text-[10px] mb-4">
                      <ShieldCheck size={16} /> Cognitive Transcript Active
                   </div>
                   <h3 className="text-3xl md:text-4xl font-black mb-6">Learning Persona</h3>
                   <div className="p-6 bg-white/10 backdrop-blur-md rounded-3xl border border-white/10 mb-6">
                      <h4 className="text-xs font-black uppercase text-slate-400 mb-2">AI Assessment</h4>
                      <p className="text-lg font-medium leading-relaxed italic">"{progress.profile.aiAssessment}"</p>
                   </div>
                   <div className="text-xs font-bold opacity-40">System last synchronized: {new Date(progress.profile.lastUpdated).toLocaleString()}</div>
                </div>
                <div className="absolute -right-12 -bottom-12 opacity-5">
                   <Brain size={300} />
                </div>
             </div>

             {/* Background & Skills */}
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-8 rounded-[32px] border border-stone-200 shadow-sm flex flex-col">
                   <div className="flex items-center justify-between mb-4">
                      <h4 className="font-black text-slate-800 flex items-center gap-2"><Edit3 size={18} className="text-violet-500" /> My Background</h4>
                      <button onClick={() => editBackground ? handleUpdateBackground() : setEditBackground(true)} className="text-xs font-black text-violet-600 hover:underline">
                         {editBackground ? "Save Changes" : "Edit Profile"}
                      </button>
                   </div>
                   {editBackground ? (
                      <textarea 
                         value={tempBackground}
                         onChange={(e) => setTempBackground(e.target.value)}
                         className="flex-1 bg-slate-50 p-4 rounded-xl border-2 border-violet-100 outline-none focus:border-violet-300 text-sm font-medium leading-relaxed min-h-[120px]"
                      />
                   ) : (
                      <p className="text-slate-500 text-sm leading-relaxed font-medium">{progress.profile.userBackground}</p>
                   )}
                </div>

                <div className="bg-white p-8 rounded-[32px] border border-stone-200 shadow-sm">
                   <h4 className="font-black text-slate-800 mb-6 flex items-center gap-2"><Sparkles size={18} className="text-amber-500" /> Skill Matrix</h4>
                   <div className="space-y-4">
                      <div>
                         <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Mastered</h5>
                         <div className="flex flex-wrap gap-2">
                            {progress.profile.skillsMastered.length === 0 ? <span className="text-xs italic text-slate-300">None yet</span> : 
                             progress.profile.skillsMastered.map(s => (
                               <span key={s} className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-bold border border-emerald-100">{s}</span>
                             ))}
                         </div>
                      </div>
                      <div>
                         <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Learning</h5>
                         <div className="flex flex-wrap gap-2">
                            {progress.profile.skillsLearning.map(s => (
                               <span key={s} className="px-3 py-1 bg-amber-50 text-amber-700 rounded-lg text-xs font-bold border border-amber-100">{s}</span>
                            ))}
                         </div>
                      </div>
                   </div>
                </div>
             </div>
          </div>
        )}

        {view === 'arena' && (
          <div className="w-full px-4 flex flex-col lg:flex-row gap-6 h-full">
            {/* Topic Selector for Arena */}
            <div className="lg:absolute top-24 right-8 z-10 flex gap-2 mb-4 lg:mb-0">
               <button 
                onClick={() => setTopic('SQL')} 
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${topic === 'SQL' ? 'bg-cyan-600 text-white shadow-md' : 'bg-white text-slate-400 border border-stone-200'}`}
               >
                 <Database size={14} /> SQL
               </button>
               <button 
                onClick={() => setTopic('DAX')} 
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${topic === 'DAX' ? 'bg-amber-500 text-white shadow-md' : 'bg-white text-slate-400 border border-stone-200'}`}
               >
                 <BarChart2 size={14} /> DAX
               </button>
               <button 
                onClick={() => setTopic('Python')} 
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${topic === 'Python' ? 'bg-yellow-500 text-white shadow-md' : 'bg-white text-slate-400 border border-stone-200'}`}
               >
                 <Terminal size={14} /> Python
               </button>
            </div>

            {/* Challenge Panel */}
            <div className="w-full lg:w-1/2 flex flex-col gap-6 overflow-y-auto custom-scrollbar">
              {!challenge ? (
                <div className="bg-white rounded-[40px] p-8 md:p-12 border border-stone-200 shadow-xl text-center flex-1 flex flex-col items-center justify-center gap-6">
                  <div className="p-6 bg-slate-50 rounded-full"><Brain size={48} className="text-slate-300" /></div>
                  <div>
                    <h3 className="text-2xl font-black text-slate-800 mb-2">Fabric & Power BI Challenge</h3>
                    <p className="text-slate-500 leading-relaxed font-medium">
                        Generate a challenge for {topic}.<br/>
                        <span className="text-xs text-slate-400 uppercase tracking-widest mt-2 block">
                            {topic === 'SQL' && 'T-SQL / Warehouse DDL'}
                            {topic === 'DAX' && 'Measures / Context Transition'}
                            {topic === 'Python' && 'PySpark / Lakehouse Notebooks'}
                        </span>
                    </p>
                  </div>
                  <button 
                    onClick={() => handleGetChallenge()}
                    disabled={isGenerating}
                    className="w-full py-4 bg-slate-900 hover:bg-black text-white font-black rounded-2xl text-lg transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isGenerating ? <RefreshCcw size={20} className="animate-spin" /> : <Sparkles size={20} />}
                    {isGenerating ? 'Analyzing Profile...' : 'Generate Challenge'}
                  </button>
                </div>
              ) : (
                <div className="bg-white rounded-[32px] p-6 border border-stone-200 shadow-sm flex flex-col gap-4 animate-in fade-in slide-in-from-left-4 duration-500">
                  <div className="flex justify-between items-start">
                    <span className="bg-amber-100 text-amber-700 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg">Level {currentLevel} • Difficulty {challenge.difficulty}/5</span>
                    <button onClick={() => handleGetChallenge()} className="text-slate-300 hover:text-slate-500"><RefreshCcw size={16} /></button>
                  </div>
                  <h3 className="text-xl font-black text-slate-800">{challenge.title}</h3>
                  
                  {/* Scenario */}
                  <div className="p-4 bg-gradient-to-br from-slate-50 to-stone-50 rounded-2xl border border-stone-100">
                    <p className="italic text-sm text-slate-600 leading-relaxed">"{challenge.scenario}"</p>
                  </div>
                  
                  {/* Task - Formatted with better parsing */}
                  <div>
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-1.5"><Terminal size={12}/> The Task</h4>
                    <div className="text-sm text-slate-700 leading-relaxed space-y-2">
                      {challenge.description.split(/\n/).filter(line => line.trim()).map((line, i) => {
                        const match = line.match(/^(\d+)[\.\)]\s*(.*)$/);
                        if (match) {
                          return (
                            <div key={i} className="flex gap-3 items-start">
                              <span className="shrink-0 w-6 h-6 rounded-full bg-slate-100 text-slate-500 text-xs font-bold flex items-center justify-center">{match[1]}</span>
                              <p className="flex-1 font-medium">{match[2].trim()}</p>
                            </div>
                          );
                        }
                        return <p key={i} className="font-medium pl-9">{line.trim()}</p>;
                      })}
                    </div>
                  </div>

                  {/* Help Section - Progressive Hints & Answer Reveal */}
                  <div className="space-y-3">
                    {/* Revealed Hints */}
                    {challenge.hints && revealedHints > 0 && (
                      <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100">
                        <h4 className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                          <Sparkles size={12}/> Hints ({revealedHints}/{challenge.hints.length})
                        </h4>
                        <ul className="text-xs text-blue-700 space-y-1">
                          {challenge.hints.slice(0, revealedHints).map((hint, i) => (
                            <li key={i} className="flex gap-2">
                              <span className="text-blue-400">•</span>
                              <span>{hint}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Revealed Answer */}
                    {showAnswer && challenge.starterCode && (
                      <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200">
                        <h4 className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                          <Code size={12}/> Example Solution
                        </h4>
                        <pre className="text-xs text-amber-800 font-mono whitespace-pre-wrap bg-amber-100/50 p-3 rounded-xl overflow-x-auto">
                          {challenge.starterCode}
                        </pre>
                      </div>
                    )}

                    {/* Help Buttons */}
                    <div className="flex gap-2">
                      {challenge.hints && challenge.hints.length > 0 && revealedHints < challenge.hints.length && (
                        <button 
                          onClick={handleRevealNextHint}
                          className="flex-1 py-2 px-3 text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-all flex items-center justify-center gap-1.5"
                        >
                          💡 Reveal Hint {revealedHints + 1}/{challenge.hints.length}
                        </button>
                      )}
                      {challenge.starterCode && !showAnswer && (
                        <button 
                          onClick={handleRevealAnswer}
                          className="flex-1 py-2 px-3 text-xs font-bold text-amber-600 bg-amber-50 hover:bg-amber-100 rounded-xl transition-all flex items-center justify-center gap-1.5"
                        >
                          🔓 Reveal Answer
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Difficulty Feedback Buttons */}
                  <div className="flex gap-2 pt-2 border-t border-stone-100">
                    <button 
                      onClick={handleTooHard}
                      disabled={isGenerating}
                      className="flex-1 py-2 px-3 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      {isGenerating ? <RefreshCcw size={12} className="animate-spin" /> : '😓'} Too Hard
                    </button>
                    <button 
                      onClick={handleTooEasy}
                      disabled={isGenerating}
                      className="flex-1 py-2 px-3 text-xs font-bold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      {isGenerating ? <RefreshCcw size={12} className="animate-spin" /> : '🚀'} Too Easy
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Code Editor Panel */}
            <div className="w-full lg:w-1/2 flex flex-col min-h-[400px] lg:min-h-0">
              <div className="bg-[#1e293b] rounded-[32px] p-4 flex flex-col flex-1 shadow-2xl relative overflow-hidden border border-slate-700">
                {/* Editor Header */}
                <div className="flex items-center justify-between px-2 mb-3 border-b border-slate-700 pb-3">
                   <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-rose-500"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-amber-500"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500"></div>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                    {topic === 'SQL' ? 'warehouse.sql' : topic === 'DAX' ? 'measure.dax' : 'notebook.py'}
                  </span>
                </div>

                {/* Feedback Overlay - Shows on top of editor when showFeedback is true */}
                {feedback && showFeedback ? (
                  <div className="flex-1 flex flex-col overflow-hidden animate-in fade-in duration-300">
                    {/* Feedback Header */}
                    <div className={`flex items-center justify-between p-3 rounded-xl mb-3 ${feedback.passed ? 'bg-emerald-500/20' : 'bg-rose-500/20'}`}>
                      <div className="flex items-center gap-2">
                        <div className={feedback.passed ? 'text-emerald-400' : 'text-rose-400'}>
                          {feedback.passed ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
                        </div>
                        <span className={`font-black text-sm uppercase tracking-tight ${feedback.passed ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {feedback.passed ? 'Level Mastered' : 'Revision Required'}
                        </span>
                      </div>
                      <button 
                        onClick={() => setShowFeedback(false)}
                        className="text-slate-400 hover:text-white text-xs font-bold px-3 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 transition-all"
                      >
                        ← Back to Editor
                      </button>
                    </div>

                    {/* Scrollable Feedback Content */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar space-y-4 pr-2">
                      {/* Summary */}
                      <p className={`text-sm font-medium leading-relaxed ${feedback.passed ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {feedback.summary}
                      </p>

                      {/* Good Points */}
                      {feedback.goodPoints.length > 0 && (
                        <div className="bg-emerald-500/10 p-4 rounded-xl border border-emerald-500/20">
                          <h6 className="text-xs font-bold text-emerald-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <CheckCircle2 size={12} /> What you did well
                          </h6>
                          <ul className="space-y-1.5">
                            {feedback.goodPoints.map((point, i) => (
                              <li key={i} className="text-sm text-emerald-200 flex gap-2">
                                <span className="text-emerald-500 shrink-0">•</span>
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Issues */}
                      {feedback.issues.length > 0 && (
                        <div className="bg-rose-500/10 p-4 rounded-xl border border-rose-500/20">
                          <h6 className="text-xs font-bold text-rose-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <XCircle size={12} /> Issues to fix
                          </h6>
                          <ul className="space-y-1.5">
                            {feedback.issues.map((issue, i) => (
                              <li key={i} className="text-sm text-rose-200 flex gap-2">
                                <span className="text-rose-500 shrink-0">•</span>
                                <span>{issue}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Corrected Code */}
                      {feedback.correctedCode && (
                        <div className="bg-amber-500/10 p-4 rounded-xl border border-amber-500/20">
                          <h6 className="text-xs font-bold text-amber-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <Code size={12} /> Corrected Code
                          </h6>
                          <pre className={`text-xs font-mono p-3 rounded-lg overflow-x-auto whitespace-pre-wrap bg-slate-900/50 ${
                            topic === 'SQL' ? 'text-cyan-300' : 
                            topic === 'DAX' ? 'text-amber-300' : 
                            'text-yellow-300'
                          }`}>
                            {feedback.correctedCode}
                          </pre>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-4 pt-3 border-t border-slate-700 flex gap-2">
                      <button 
                        onClick={() => setShowFeedback(false)}
                        className="flex-1 py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-sm transition-all"
                      >
                        Edit Code
                      </button>
                      {feedback.passed && (
                        <button 
                          onClick={() => { setFeedback(null); setShowFeedback(false); handleGetChallenge(); }}
                          className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl text-sm transition-all flex items-center justify-center gap-2"
                        >
                          <Sparkles size={16} /> Next Challenge
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Code Editor */}
                    <textarea 
                      value={userCode}
                      onChange={(e) => setUserCode(e.target.value)}
                      placeholder={challenge ? `-- Solving: ${challenge.title}...` : "-- Generate a challenge to begin code entry..."}
                      disabled={!challenge || isSubmitting}
                      className={`flex-1 bg-transparent font-mono text-sm md:text-base resize-none outline-none custom-scrollbar p-2 placeholder-slate-600 leading-relaxed ${
                          topic === 'SQL' ? 'text-cyan-400' : topic === 'DAX' ? 'text-amber-400' : 'text-yellow-400'
                      }`}
                    />
                    {challenge && (
                      <div className="mt-4 flex justify-between items-center">
                        {/* View Feedback Button - shows when feedback exists but is hidden */}
                        {feedback && !showFeedback ? (
                          <button 
                            onClick={() => setShowFeedback(true)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                              feedback.passed 
                                ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30' 
                                : 'bg-rose-500/20 text-rose-400 hover:bg-rose-500/30'
                            }`}
                          >
                            {feedback.passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                            View Feedback
                          </button>
                        ) : <div />}
                        <button onClick={handleSubmit} disabled={isSubmitting || !userCode.trim()} className="px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-black rounded-xl text-sm transition-all flex items-center gap-2 shadow-lg disabled:opacity-30">
                          {isSubmitting ? <RefreshCcw size={16} className="animate-spin" /> : <Send size={16} />}
                          {isSubmitting ? 'AI Evaluation...' : 'Submit Solution'}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const HistoryView = ({ history }: { history: CodeProgress['history'] }) => (
  <div className="max-w-4xl mx-auto space-y-4 animate-in fade-in duration-500 pb-10">
    <div className="flex items-center justify-between mb-8">
      <h3 className="text-xl font-black text-slate-800 flex items-center gap-2"><History size={24} className="text-slate-400" /> Challenge History</h3>
    </div>
    {history.length === 0 ? (
      <div className="bg-white p-12 rounded-[40px] border border-stone-200 text-center text-slate-400 italic font-medium">No attempts recorded yet.</div>
    ) : (
      history.map((item) => (
        <div key={item.id} className="bg-white p-6 rounded-[32px] border border-stone-200 shadow-sm flex flex-col md:flex-row gap-4 items-start">
          <div className={`p-3 rounded-2xl shrink-0 ${item.result === 'pass' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
            {item.result === 'pass' ? <Trophy size={20} /> : <XCircle size={20} />}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{item.topic}</span>
              <span className="text-[10px] font-bold text-slate-400">{new Date(item.date).toLocaleDateString()}</span>
            </div>
            <h4 className="font-black text-slate-800 text-lg mb-2">{item.title}</h4>
            <p className="text-sm text-slate-500 leading-relaxed italic">"{item.feedback}"</p>
          </div>
        </div>
      ))
    )}
  </div>
);
