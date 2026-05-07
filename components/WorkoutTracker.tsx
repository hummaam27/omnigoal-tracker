
import React, { useState, useEffect } from 'react';
import { AppData, WorkoutProgram, SetLog } from '../types';
import { generateInitialProgram, generateScheduleForDays, generateCoachMessage, generateAICoachMessage, ROADMAP_TEXT } from '../services/workoutProgram';
import { getHealthData } from '../services/db';
import { calculateDerivedData } from '../services/healthDerived';
import { Dumbbell, Calendar as CalIcon, CheckCircle2, MessageSquare, Trophy, Sparkles, Target, TrendingUp, Edit3, Save, ChevronRight } from 'lucide-react';

// Note: All data syncing is now handled centrally in App.tsx
// This component just manages workout-specific UI state

interface WorkoutTrackerProps {
  data: AppData;
  setData: React.Dispatch<React.SetStateAction<AppData>>;
}

export const WorkoutTracker: React.FC<WorkoutTrackerProps> = ({ data, setData }) => {
  const [activeTab, setActiveTab] = useState<'today' | 'schedule' | 'coach' | 'goals' | 'setup'>('today');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  
  // Initialize program if none exists
  const program = data.workout;

  // Auto-calculate current month based on start date when program loads
  useEffect(() => {
    if (program && program.isActive && program.startDate) {
      const startDate = new Date(program.startDate);
      const now = new Date();
      const monthsElapsed = Math.floor((now.getTime() - startDate.getTime()) / (30 * 24 * 60 * 60 * 1000));
      const calculatedMonth = Math.min(Math.max(1, monthsElapsed + 1), 6);
      
      if (program.currentMonth !== calculatedMonth) {
        setData(prev => ({
          ...prev,
          workout: { ...prev.workout!, currentMonth: calculatedMonth }
        }));
      }
    }
  }, [program?.startDate]);

  // Helper: Get previous weight for an exercise
  const getPreviousWeight = (exerciseName: string): number | null => {
    if (!program) return null;
    const completedSessions = program.sessions
      .filter(s => s.status === 'completed')
      .sort((a, b) => new Date(b.completedAt || b.date).getTime() - new Date(a.completedAt || a.date).getTime());
    
    for (const session of completedSessions) {
      const exercise = session.exercises.find(ex => ex.name === exerciseName);
      if (exercise) {
        const completedSet = exercise.sets.find(s => s.completed && s.weight > 0);
        if (completedSet) return completedSet.weight;
      }
    }
    return null;
  };

  // Actions
  const handleStartProgram = () => {
    const newProgram = generateInitialProgram();
    // Generate first 14 days
    const schedule = generateScheduleForDays(newProgram, 14);
    newProgram.sessions = schedule;
    
    setData(prev => ({ ...prev, workout: newProgram }));
    setActiveTab('today');
  };

  const handleCompleteSession = (sessionId: string) => {
    if (!program) return;
    const updatedSessions = program.sessions.map(s => 
      s.id === sessionId ? { ...s, status: 'completed' as const, completedAt: new Date().toISOString() } : s
    );
    
    // Trigger Basic Rule Engine Coach Update
    const newCoachMsg = generateCoachMessage({ ...program, sessions: updatedSessions });
    
    setData(prev => ({ 
      ...prev, 
      workout: { 
        ...prev.workout!, 
        sessions: updatedSessions,
        coachMessages: [newCoachMsg, ...prev.workout!.coachMessages] 
      } 
    }));
  };

  const handleGenerateAIInsight = async () => {
    if (!program) return;
    
    // 1. Gather Rich Health Context from IndexedDB (if available)
    let healthContext = "No health data connected. (User has not synced Health Pulse yet).";
    try {
        const dbData = await getHealthData();
        if (dbData && dbData.timeseries.length > 0) {
            const derived = calculateDerivedData(dbData.timeseries, dbData.latest.profile);
            const last3 = derived.slice(-3);
            healthContext = `
              Recent Physiology (Last 3 Data Points):
              ${last3.map(d => `- ${d.date}: Recovery ${d.recovery_score}/100, Sleep Debt ${d.sleep_debt_7d?.toFixed(1)}h, Stress ${d.stress_score}/100`).join('\n')}
              
              Current Baseline Status: ${derived[derived.length-1].baseline_status}
              Latest Weight: ${dbData.latest.profile?.weight_kg || 'Unknown'}kg
            `;
        }
    } catch (e) {
        console.warn("Could not fetch health context for AI", e);
    }

    // 2. Ask Gemini
    const aiMsg = await generateAICoachMessage(program, healthContext);
    
    setData(prev => ({ 
        ...prev, 
        workout: { 
          ...prev.workout!, 
          coachMessages: [aiMsg, ...prev.workout!.coachMessages] 
        } 
      }));
  };

  // Views
  if (!program || !program.isActive) {
    return <SetupView onStart={handleStartProgram} />;
  }

  return (
    <div className="h-full flex flex-col bg-[#FFF8F0] text-slate-700 overflow-hidden">
      {/* Header */}
      <div className="p-4 md:p-8 pb-4 shrink-0 flex justify-between items-center">
        <div>
           <h2 className="text-2xl md:text-3xl font-black flex items-center gap-3 text-slate-800">
             <Dumbbell className="text-amber-600" size={28} />
             Workout Lab
           </h2>
           <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest">Month {program.currentMonth} • Phase: Hypertrophy</p>
        </div>
        <div className="flex gap-2">
            <button onClick={() => setActiveTab('today')} className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${activeTab === 'today' ? 'bg-amber-500 text-white' : 'bg-white text-slate-400'}`}>Today</button>
            <button onClick={() => setActiveTab('schedule')} className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${activeTab === 'schedule' ? 'bg-amber-500 text-white' : 'bg-white text-slate-400'}`}>Schedule</button>
            <button onClick={() => setActiveTab('coach')} className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${activeTab === 'coach' ? 'bg-amber-500 text-white' : 'bg-white text-slate-400'}`}>Coach</button>
            <button onClick={() => setActiveTab('goals')} className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${activeTab === 'goals' ? 'bg-amber-500 text-white' : 'bg-white text-slate-400'}`}>Goals</button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-8 pt-0">
        {activeTab === 'today' && <TodayView program={program} onComplete={handleCompleteSession} setData={setData} getPreviousWeight={getPreviousWeight} />}
        {activeTab === 'schedule' && <ScheduleView program={program} onSelectSession={(id) => setSelectedSessionId(id)} selectedSessionId={selectedSessionId} onComplete={handleCompleteSession} setData={setData} getPreviousWeight={getPreviousWeight} />}
        {activeTab === 'coach' && <CoachView program={program} onAskAI={handleGenerateAIInsight} />}
        {activeTab === 'goals' && <GoalsView program={program} setData={setData} />}
      </div>
    </div>
  );
};

// --- Sub-Components ---

const SetupView = ({ onStart }: { onStart: () => void }) => (
  <div className="flex flex-col items-center justify-center h-full p-8 text-center max-w-2xl mx-auto">
    <div className="bg-white p-10 rounded-[40px] shadow-xl border border-stone-200">
        <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6 text-amber-600">
            <Trophy size={40} />
        </div>
        <h1 className="text-3xl font-black text-slate-800 mb-4">6-Month Transformation</h1>
        <p className="text-slate-500 mb-8 leading-relaxed">
            Ready to start the "Belly Fat Loss + Chest Growth" protocol? 
            This will set up your daily schedule, activate the AI coach, and prepare your logging templates.
        </p>
        <div className="text-left bg-stone-50 p-6 rounded-2xl mb-8 border border-stone-100">
            <h3 className="font-bold text-slate-700 mb-2">Requirements:</h3>
            <ul className="space-y-2 text-sm text-slate-600">
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-emerald-500"/> Peloton / Spin Bike</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-emerald-500"/> Dumbbells (up to 50lb)</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-emerald-500"/> Consistency (4x/week)</li>
            </ul>
        </div>
        <button onClick={onStart} className="w-full py-4 bg-slate-900 hover:bg-black text-white font-black rounded-2xl text-lg transition-all shadow-lg hover:shadow-xl hover:-translate-y-1">
            Initialize Program
        </button>
    </div>
  </div>
);

const TodayView = ({ program, onComplete, setData, getPreviousWeight }: { program: WorkoutProgram, onComplete: (id: string) => void, setData: React.Dispatch<React.SetStateAction<AppData>>, getPreviousWeight: (name: string) => number | null }) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const session = program.sessions.find(s => s.date === todayStr);

    if (!session) {
        return (
            <div className="text-center py-20 opacity-50">
                <div className="bg-stone-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"><CalIcon size={32}/></div>
                <h3 className="text-xl font-bold">Rest Day</h3>
                <p>No workout scheduled for today.</p>
            </div>
        );
    }

    const isCompleted = session.status === 'completed';

    const reopenSession = () => {
        const updatedSessions = program.sessions.map(s => 
            s.id === session.id ? { ...s, status: 'scheduled' as const, completedAt: undefined } : s
        );
        setData(prev => ({ ...prev, workout: { ...prev.workout!, sessions: updatedSessions } }));
    };

    const updateSet = (exerciseId: string, setId: string, field: keyof SetLog, value: any) => {
        const updatedSessions = program.sessions.map(s => {
            if (s.id === session.id) {
                return {
                    ...s,
                    exercises: s.exercises.map(ex => {
                        if (ex.id === exerciseId) {
                            return {
                                ...ex,
                                sets: ex.sets.map(set => set.id === setId ? { ...set, [field]: value } : set)
                            };
                        }
                        return ex;
                    })
                };
            }
            return s;
        });
        setData(prev => ({ ...prev, workout: { ...prev.workout!, sessions: updatedSessions } }));
    };

    const toggleSetComplete = (exerciseId: string, setId: string) => {
         const updatedSessions = program.sessions.map(s => {
            if (s.id === session.id) {
                return {
                    ...s,
                    exercises: s.exercises.map(ex => {
                        if (ex.id === exerciseId) {
                            return {
                                ...ex,
                                sets: ex.sets.map(set => set.id === setId ? { ...set, completed: !set.completed } : set)
                            };
                        }
                        return ex;
                    })
                };
            }
            return s;
        });
        setData(prev => ({ ...prev, workout: { ...prev.workout!, sessions: updatedSessions } }));
    };

    return (
        <div className="max-w-3xl mx-auto animate-in slide-in-from-bottom-4 duration-500 relative">
            <div className="bg-white rounded-[32px] p-6 md:p-8 border border-stone-200 shadow-xl mb-8">
                <div className="flex justify-between items-start mb-6">
                    <div>
                        <div className="flex items-center gap-2 mb-2">
                            <span className="inline-block px-3 py-1 bg-amber-100 text-amber-700 text-[10px] font-black uppercase tracking-widest rounded-lg">
                                {session.type}
                            </span>
                            {isCompleted && (
                                <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase tracking-widest rounded-lg flex items-center gap-1">
                                    <CheckCircle2 size={12} /> Completed
                                </span>
                            )}
                        </div>
                        <h2 className="text-3xl font-black text-slate-800">{session.title}</h2>
                    </div>
                    {isCompleted ? (
                        <button onClick={reopenSession} className="px-6 py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl shadow-lg shadow-amber-200 transition-all flex items-center gap-2">
                            <Edit3 size={18} /> Edit Session
                        </button>
                    ) : (
                        <button onClick={() => onComplete(session.id)} className="px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-200 transition-all flex items-center gap-2">
                            <CheckCircle2 size={18} /> Finish
                        </button>
                    )}
                </div>

                <div className="space-y-6">
                    {session.exercises.map((ex, idx) => (
                        <div key={ex.id} className="bg-stone-50 rounded-2xl p-5 border border-stone-100">
                            <div className="flex items-center justify-between mb-4">
                                <h4 className="font-bold text-lg text-slate-800 flex items-center gap-3">
                                    <span className="text-slate-300">0{idx + 1}</span> 
                                    {ex.name}
                                </h4>
                                <div className="text-xs font-bold text-slate-400 px-2 py-1 bg-white rounded-lg border border-stone-100">Rest: {ex.restTimerSeconds}s</div>
                            </div>
                            
                            {/* Grid Header */}
                            <div className="grid grid-cols-10 gap-2 mb-2 px-2 text-[10px] font-black uppercase text-slate-400 tracking-widest text-center">
                                <div className="col-span-1">Set</div>
                                <div className="col-span-3">Previous</div>
                                <div className="col-span-2">lbs</div>
                                <div className="col-span-2">Reps</div>
                                <div className="col-span-2">Done</div>
                            </div>

                            <div className="space-y-2">
                                {ex.sets.map((set, sIdx) => (
                                    <div key={set.id} className={`grid grid-cols-10 gap-2 items-center p-2 rounded-xl transition-colors ${set.completed ? 'bg-emerald-100/50' : 'bg-white border border-stone-200'}`}>
                                        <div className="col-span-1 text-center font-bold text-slate-500 text-sm">{sIdx + 1}</div>
                                        <div className="col-span-3 text-center text-xs text-slate-400 font-medium">{getPreviousWeight(ex.name) ? `${getPreviousWeight(ex.name)} lbs` : '-'}</div>
                                        <div className="col-span-2">
                                            <input 
                                                type="number" 
                                                placeholder="0"
                                                className="w-full bg-transparent text-center font-bold text-slate-800 outline-none border-b border-transparent focus:border-amber-400"
                                                value={set.weight || ''}
                                                onChange={(e) => updateSet(ex.id, set.id, 'weight', parseFloat(e.target.value))}
                                            />
                                        </div>
                                        <div className="col-span-2">
                                            <input 
                                                type="number" 
                                                placeholder={`${set.targetRepsMin}-${set.targetRepsMax}`}
                                                className="w-full bg-transparent text-center font-bold text-slate-800 outline-none border-b border-transparent focus:border-amber-400 placeholder-slate-300"
                                                value={set.reps || ''}
                                                onChange={(e) => updateSet(ex.id, set.id, 'reps', parseFloat(e.target.value))}
                                            />
                                        </div>
                                        <div className="col-span-2 flex justify-center">
                                            <button 
                                                onClick={() => toggleSetComplete(ex.id, set.id)}
                                                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${set.completed ? 'bg-emerald-500 text-white' : 'bg-stone-100 text-stone-300 hover:bg-stone-200'}`}
                                            >
                                                <CheckCircle2 size={16} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

interface ScheduleViewProps {
    program: WorkoutProgram;
    onSelectSession: (id: string | null) => void;
    selectedSessionId: string | null;
    onComplete: (sessionId: string) => void;
    setData: React.Dispatch<React.SetStateAction<AppData>>;
    getPreviousWeight: (name: string) => number | null;
}

const ScheduleView = ({ program, onSelectSession, selectedSessionId, onComplete, setData, getPreviousWeight }: ScheduleViewProps) => {
    const selectedSession = selectedSessionId ? program.sessions.find(s => s.id === selectedSessionId) : null;

    const reopenSession = (sessionId: string) => {
        const updatedSessions = program.sessions.map(s => 
            s.id === sessionId ? { ...s, status: 'scheduled' as const, completedAt: undefined } : s
        );
        setData(prev => ({ ...prev, workout: { ...prev.workout!, sessions: updatedSessions } }));
    };

    const updateSet = (sessionId: string, exerciseId: string, setId: string, field: keyof SetLog, value: any) => {
        const updatedSessions = program.sessions.map(s => {
            if (s.id === sessionId) {
                return {
                    ...s,
                    exercises: s.exercises.map(ex => {
                        if (ex.id === exerciseId) {
                            return {
                                ...ex,
                                sets: ex.sets.map(set => set.id === setId ? { ...set, [field]: value } : set)
                            };
                        }
                        return ex;
                    })
                };
            }
            return s;
        });
        setData(prev => ({ ...prev, workout: { ...prev.workout!, sessions: updatedSessions } }));
    };

    const toggleSetComplete = (sessionId: string, exerciseId: string, setId: string) => {
        const updatedSessions = program.sessions.map(s => {
            if (s.id === sessionId) {
                return {
                    ...s,
                    exercises: s.exercises.map(ex => {
                        if (ex.id === exerciseId) {
                            return {
                                ...ex,
                                sets: ex.sets.map(set => set.id === setId ? { ...set, completed: !set.completed } : set)
                            };
                        }
                        return ex;
                    })
                };
            }
            return s;
        });
        setData(prev => ({ ...prev, workout: { ...prev.workout!, sessions: updatedSessions } }));
    };

    // Show session detail view when a session is selected
    if (selectedSession) {
        const isCompleted = selectedSession.status === 'completed';
        return (
            <div className="max-w-3xl mx-auto animate-in slide-in-from-bottom-4 duration-500">
                <button 
                    onClick={() => onSelectSession(null)} 
                    className="mb-4 px-4 py-2 text-sm font-bold text-slate-500 hover:text-slate-700 flex items-center gap-2"
                >
                    ← Back to Schedule
                </button>
                <div className="bg-white rounded-[32px] p-6 md:p-8 border border-stone-200 shadow-xl mb-8">
                    <div className="flex justify-between items-start mb-6">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="inline-block px-3 py-1 bg-amber-100 text-amber-700 text-[10px] font-black uppercase tracking-widest rounded-lg">
                                    {selectedSession.type}
                                </span>
                                {isCompleted && (
                                    <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase tracking-widest rounded-lg flex items-center gap-1">
                                        <CheckCircle2 size={12} /> Completed
                                    </span>
                                )}
                            </div>
                            <h2 className="text-3xl font-black text-slate-800">{selectedSession.title}</h2>
                            <p className="text-sm text-slate-400 mt-1">
                                {new Date(selectedSession.date).toLocaleDateString(undefined, {weekday: 'long', month: 'long', day: 'numeric'})}
                            </p>
                        </div>
                        {isCompleted ? (
                            <button onClick={() => { reopenSession(selectedSession.id); }} className="px-6 py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl shadow-lg shadow-amber-200 transition-all flex items-center gap-2">
                                <Edit3 size={18} /> Edit Session
                            </button>
                        ) : (
                            <button onClick={() => { onComplete(selectedSession.id); onSelectSession(null); }} className="px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-200 transition-all flex items-center gap-2">
                                <CheckCircle2 size={18} /> Finish
                            </button>
                        )}
                    </div>

                    <div className="space-y-6">
                        {selectedSession.exercises.map((ex, idx) => (
                            <div key={ex.id} className="bg-stone-50 rounded-2xl p-5 border border-stone-100">
                                <div className="flex items-center justify-between mb-4">
                                    <h4 className="font-bold text-lg text-slate-800 flex items-center gap-3">
                                        <span className="text-slate-300">0{idx + 1}</span> 
                                        {ex.name}
                                    </h4>
                                    <div className="text-xs font-bold text-slate-400 px-2 py-1 bg-white rounded-lg border border-stone-100">Rest: {ex.restTimerSeconds}s</div>
                                </div>
                                
                                <div className="grid grid-cols-10 gap-2 mb-2 px-2 text-[10px] font-black uppercase text-slate-400 tracking-widest text-center">
                                    <div className="col-span-1">Set</div>
                                    <div className="col-span-3">Previous</div>
                                    <div className="col-span-2">lbs</div>
                                    <div className="col-span-2">Reps</div>
                                    <div className="col-span-2">Done</div>
                                </div>

                                <div className="space-y-2">
                                    {ex.sets.map((set, sIdx) => (
                                        <div key={set.id} className={`grid grid-cols-10 gap-2 items-center p-2 rounded-xl transition-colors ${set.completed ? 'bg-emerald-100/50' : 'bg-white border border-stone-200'}`}>
                                            <div className="col-span-1 text-center font-bold text-slate-500 text-sm">{sIdx + 1}</div>
                                            <div className="col-span-3 text-center text-xs text-slate-400 font-medium">{getPreviousWeight(ex.name) ? `${getPreviousWeight(ex.name)} lbs` : '-'}</div>
                                            <div className="col-span-2">
                                                <input 
                                                    type="number" 
                                                    placeholder="0"
                                                    className="w-full bg-transparent text-center font-bold text-slate-800 outline-none border-b border-transparent focus:border-amber-400"
                                                    value={set.weight || ''}
                                                    onChange={(e) => updateSet(selectedSession.id, ex.id, set.id, 'weight', parseFloat(e.target.value))}
                                                />
                                            </div>
                                            <div className="col-span-2">
                                                <input 
                                                    type="number" 
                                                    placeholder={`${set.targetRepsMin}-${set.targetRepsMax}`}
                                                    className="w-full bg-transparent text-center font-bold text-slate-800 outline-none border-b border-transparent focus:border-amber-400 placeholder-slate-300"
                                                    value={set.reps || ''}
                                                    onChange={(e) => updateSet(selectedSession.id, ex.id, set.id, 'reps', parseFloat(e.target.value))}
                                                />
                                            </div>
                                            <div className="col-span-2 flex justify-center">
                                                <button 
                                                    onClick={() => toggleSetComplete(selectedSession.id, ex.id, set.id)}
                                                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${set.completed ? 'bg-emerald-500 text-white' : 'bg-stone-100 text-stone-300 hover:bg-stone-200'}`}
                                                >
                                                    <CheckCircle2 size={16} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    // Default: show session list
    return (
        <div className="max-w-4xl mx-auto">
            <h3 className="text-xl font-black text-slate-800 mb-6">Upcoming Sessions</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {program.sessions.sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()).map(session => {
                    const isCompleted = session.status === 'completed';
                    const isToday = session.date === new Date().toISOString().split('T')[0];
                    
                    return (
                        <div 
                            key={session.id} 
                            onClick={() => onSelectSession(session.id)}
                            className={`p-5 rounded-2xl border transition-all cursor-pointer hover:shadow-md hover:-translate-y-1 ${isCompleted ? 'bg-emerald-50/50 border-emerald-100' : isToday ? 'bg-white border-amber-300 shadow-md ring-2 ring-amber-100' : 'bg-white border-stone-200 hover:border-amber-200'}`}
                        >
                            <div className="flex justify-between items-start mb-2">
                                <span className="text-xs font-bold text-slate-400 flex items-center gap-1">
                                    <CalIcon size={12} /> {new Date(session.date).toLocaleDateString(undefined, {weekday: 'short', month: 'short', day: 'numeric'})}
                                </span>
                                {isCompleted && <CheckCircle2 size={16} className="text-emerald-500"/>}
                            </div>
                            <h4 className="font-bold text-slate-800 mb-1">{session.title}</h4>
                            <span className="text-[10px] font-black uppercase tracking-widest text-amber-600 bg-amber-50 px-2 py-1 rounded-md">{session.type}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

const CoachView = ({ program, onAskAI }: { program: WorkoutProgram, onAskAI: () => void }) => {
    const [isThinking, setIsThinking] = useState(false);

    const handleAsk = async () => {
        setIsThinking(true);
        await onAskAI();
        setIsThinking(false);
    }

    return (
        <div className="max-w-3xl mx-auto">
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-[40px] p-8 md:p-12 mb-8 shadow-2xl relative overflow-hidden">
                <div className="relative z-10">
                    <div className="flex justify-between items-start">
                        <div>
                            <div className="flex items-center gap-2 opacity-70 mb-4 font-bold uppercase tracking-widest text-xs">
                                <MessageSquare size={14} /> AI Coach Intelligence
                            </div>
                            {program.coachMessages.length > 0 ? (
                                <div>
                                    <h2 className="text-2xl md:text-3xl font-bold leading-relaxed mb-6">"{program.coachMessages[0].text}"</h2>
                                    <div className="flex items-center gap-2 text-sm font-medium opacity-50">
                                        <span>Updated {new Date(program.coachMessages[0].date).toLocaleTimeString()}</span>
                                    </div>
                                </div>
                            ) : (
                                <p className="opacity-50 italic">Analysis pending...</p>
                            )}
                        </div>
                    </div>
                    
                    <button 
                        onClick={handleAsk}
                        disabled={isThinking}
                        className="mt-6 bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md px-6 py-3 rounded-xl font-bold text-sm flex items-center gap-2 transition-all"
                    >
                        {isThinking ? <Sparkles className="animate-spin" size={16}/> : <Sparkles size={16}/>}
                        {isThinking ? 'Analyzing with Gemini...' : 'Analyze with Gemini AI'}
                    </button>
                </div>
                {/* Decor */}
                <div className="absolute -right-10 -bottom-10 opacity-10">
                    <Trophy size={200} />
                </div>
            </div>

            <div className="bg-white p-8 rounded-[32px] border border-stone-200 shadow-sm">
                 <h3 className="font-black text-slate-800 mb-4">Program Rules & Logic</h3>
                 <p className="text-slate-500 text-sm leading-relaxed mb-4">
                     This module uses a hybrid engine. 
                     The <b>Rule Engine</b> handles the daily schedule and basic volume checks instantly.
                     The <b>Gemini AI</b> analyzes your long-term consistency and physiology (Sleep, Recovery) when you click "Analyze".
                 </p>
                 <div className="bg-stone-100 p-4 rounded-xl text-xs font-mono text-stone-500">
                     Current Logic: Hypertrophy_Block_A (Month {program.currentMonth})
                 </div>
            </div>
        </div>
    );
};

const GoalsView = ({ program, setData }: { program: WorkoutProgram, setData: React.Dispatch<React.SetStateAction<AppData>> }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedGoal, setEditedGoal] = useState(program.goalText || ROADMAP_TEXT);

    // Calculate stats
    const completedSessions = program.sessions.filter(s => s.status === 'completed').length;
    const totalScheduled = program.sessions.length;
    const completionRate = totalScheduled > 0 ? Math.round((completedSessions / totalScheduled) * 100) : 0;
    
    // Calculate total volume (sets x reps x weight)
    const totalVolume = program.sessions
        .filter(s => s.status === 'completed')
        .reduce((acc, session) => {
            return acc + session.exercises.reduce((exAcc, ex) => {
                return exAcc + ex.sets.reduce((setAcc, set) => {
                    if (set.completed && set.weight && set.reps) {
                        return setAcc + (set.weight * set.reps);
                    }
                    return setAcc;
                }, 0);
            }, 0);
        }, 0);

    // Days since start
    const daysSinceStart = Math.floor((new Date().getTime() - new Date(program.startDate).getTime()) / (24 * 60 * 60 * 1000));

    const handleSaveGoal = () => {
        setData(prev => ({
            ...prev,
            workout: { ...prev.workout!, goalText: editedGoal }
        }));
        setIsEditing(false);
    };

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            {/* Stats Overview */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-stone-200 text-center">
                    <div className="text-3xl font-black text-amber-500">{program.currentMonth}</div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wide">Month</div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-stone-200 text-center">
                    <div className="text-3xl font-black text-emerald-500">{completedSessions}</div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wide">Sessions Done</div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-stone-200 text-center">
                    <div className="text-3xl font-black text-blue-500">{completionRate}%</div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wide">Completion</div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-stone-200 text-center">
                    <div className="text-3xl font-black text-purple-500">{Math.round(totalVolume / 1000)}k</div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wide">Total Volume (lbs)</div>
                </div>
            </div>

            {/* Progress Bar */}
            <div className="bg-white p-6 rounded-2xl border border-stone-200">
                <div className="flex justify-between items-center mb-3">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <TrendingUp size={18} className="text-amber-500" /> Program Progress
                    </h3>
                    <span className="text-sm font-bold text-slate-400">{daysSinceStart} days in</span>
                </div>
                <div className="h-4 bg-stone-100 rounded-full overflow-hidden">
                    <div 
                        className="h-full bg-gradient-to-r from-amber-400 to-amber-600 rounded-full transition-all duration-500"
                        style={{ width: `${Math.min((program.currentMonth / 6) * 100, 100)}%` }}
                    />
                </div>
                <div className="flex justify-between text-xs font-bold text-slate-400 mt-2">
                    <span>Month 1</span>
                    <span>Month 6</span>
                </div>
            </div>

            {/* Goals Section */}
            <div className="bg-white p-6 rounded-2xl border border-stone-200">
                <div className="flex justify-between items-start mb-4">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <Target size={18} className="text-amber-500" /> Program Goals & Roadmap
                    </h3>
                    <button 
                        onClick={() => isEditing ? handleSaveGoal() : setIsEditing(true)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                            isEditing 
                                ? 'bg-emerald-500 text-white hover:bg-emerald-600' 
                                : 'bg-stone-100 text-slate-500 hover:bg-stone-200'
                        }`}
                    >
                        {isEditing ? <><Save size={14} /> Save</> : <><Edit3 size={14} /> Edit</>}
                    </button>
                </div>
                
                {isEditing ? (
                    <textarea
                        value={editedGoal}
                        onChange={(e) => setEditedGoal(e.target.value)}
                        className="w-full h-64 p-4 bg-stone-50 rounded-xl border border-stone-200 text-sm font-mono text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                ) : (
                    <div className="bg-stone-50 p-4 rounded-xl">
                        <pre className="text-sm text-slate-600 whitespace-pre-wrap font-sans leading-relaxed">
                            {program.goalText || ROADMAP_TEXT}
                        </pre>
                    </div>
                )}
            </div>

            {/* Quick Actions */}
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-6 rounded-2xl text-white">
                <h3 className="font-bold mb-4 flex items-center gap-2">
                    <ChevronRight size={18} /> Quick Actions
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <button 
                        onClick={() => {
                            if (confirm('This will reset your entire program. Are you sure?')) {
                                setData(prev => ({ ...prev, workout: null }));
                            }
                        }}
                        className="p-4 bg-white/10 hover:bg-white/20 rounded-xl text-left transition-all"
                    >
                        <div className="font-bold text-sm">Reset Program</div>
                        <div className="text-xs opacity-60">Start fresh from Month 1</div>
                    </button>
                    <button 
                        onClick={() => {
                            const newMonth = Math.min(program.currentMonth + 1, 6);
                            setData(prev => ({ ...prev, workout: { ...prev.workout!, currentMonth: newMonth } }));
                        }}
                        className="p-4 bg-white/10 hover:bg-white/20 rounded-xl text-left transition-all"
                    >
                        <div className="font-bold text-sm">Advance to Next Month</div>
                        <div className="text-xs opacity-60">Move to Month {Math.min(program.currentMonth + 1, 6)}</div>
                    </button>
                </div>
            </div>
        </div>
    );
};
