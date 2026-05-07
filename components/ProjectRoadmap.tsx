import React, { useState, useEffect, useRef } from 'react';
import { ProjectBoard, ProjectGoal, Quarter } from '../types';
import { Target, Briefcase, Folder, FolderPlus, Trash2, Plus, X, Layout, Filter, GripVertical } from 'lucide-react';

interface ProjectRoadmapProps {
  boards: ProjectBoard[];
  setBoards: React.Dispatch<React.SetStateAction<ProjectBoard[]>>;
}

export const ProjectRoadmap: React.FC<ProjectRoadmapProps> = ({ boards, setBoards }) => {
  const [activeBoardId, setActiveBoardId] = useState<string>(boards[0]?.id || '');
  const [newTitle, setNewTitle] = useState('');
  const [newBoardName, setNewBoardName] = useState('');
  const [isCreatingBoard, setIsCreatingBoard] = useState(false);
  const [quarterFilter, setQuarterFilter] = useState<Quarter | 'ALL'>('ALL');
  
  // New state for Drag and Drop & Quarter Selection
  const [draggedGoalId, setDraggedGoalId] = useState<string | null>(null);
  const [selectedQuarter, setSelectedQuarter] = useState<Quarter>(Quarter.Q1);

  // Use a ref to track if we are waiting for a new board to appear in props to switch to it
  const pendingBoardSwitch = useRef<string | null>(null);

  useEffect(() => {
    // 1. Priority: If we just created a board, switch to it once it appears in the props
    if (pendingBoardSwitch.current) {
      const pendingBoard = boards.find(b => b.id === pendingBoardSwitch.current);
      if (pendingBoard) {
        setActiveBoardId(pendingBoard.id);
        pendingBoardSwitch.current = null;
        return;
      }
    }

    // 2. Validation: Ensure current activeBoardId is valid
    const isValidBoard = boards.find(b => b.id === activeBoardId);
    
    if (!isValidBoard) {
        if (boards.length > 0) {
            // If deleted active board, switch to the first available one
            setActiveBoardId(boards[0].id);
        } else {
            // No boards left
            setActiveBoardId('');
        }
    }
  }, [boards, activeBoardId]);

  // Set default quarter based on current date on mount
  useEffect(() => {
    const month = new Date().getMonth();
    let currentQ = Quarter.Q1;
    if (month >= 3 && month <= 5) currentQ = Quarter.Q2;
    if (month >= 6 && month <= 8) currentQ = Quarter.Q3;
    if (month >= 9) currentQ = Quarter.Q4;
    setSelectedQuarter(currentQ);
  }, []);

  const activeBoard = boards.find(b => b.id === activeBoardId);

  const addProjectGoal = () => {
    if (!newTitle.trim() || !activeBoardId) return;
    
    const goal: ProjectGoal = {
      id: crypto.randomUUID(),
      title: newTitle,
      description: '',
      quarter: selectedQuarter,
      status: 'planned'
    };
    
    setBoards(prevBoards => prevBoards.map(b => {
      if (b.id === activeBoardId) {
        return { ...b, goals: [...b.goals, goal] };
      }
      return b;
    }));
    setNewTitle('');
  };

  const deleteProjectGoal = (goalId: string) => {
    setBoards(prevBoards => prevBoards.map(b => {
      if (b.id === activeBoardId) {
        return { ...b, goals: b.goals.filter(g => g.id !== goalId) };
      }
      return b;
    }));
  };

  const createBoard = () => {
    if (!newBoardName.trim()) return;
    
    const newId = crypto.randomUUID();
    const newBoard: ProjectBoard = {
      id: newId,
      name: newBoardName,
      goals: []
    };
    
    // Use functional update to ensure we have the latest state
    setBoards(prevBoards => [...prevBoards, newBoard]);
    
    // Mark this ID as pending switch (will be handled by useEffect when props update)
    pendingBoardSwitch.current = newId;
    
    setNewBoardName('');
    setIsCreatingBoard(false);
  };

  const deleteBoard = (boardId: string) => {
    if (window.confirm("Are you sure you want to delete this project board?")) {
      setBoards(prevBoards => prevBoards.filter(b => b.id !== boardId));
    }
  };

  const toggleGoalStatus = (goalId: string) => {
    setBoards(prevBoards => prevBoards.map(b => {
      if (b.id === activeBoardId) {
        return {
          ...b,
          goals: b.goals.map(g => {
            if (g.id === goalId) {
              const statusOrder: ProjectGoal['status'][] = ['planned', 'in-progress', 'completed'];
              const currentIndex = statusOrder.indexOf(g.status);
              const nextStatus = statusOrder[(currentIndex + 1) % statusOrder.length];
              return { ...g, status: nextStatus };
            }
            return g;
          })
        };
      }
      return b;
    }));
  };

  // --- Drag and Drop Logic ---

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedGoalId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); // Necessary to allow dropping
  };

  const handleDropOnQuarter = (e: React.DragEvent, quarter: Quarter) => {
    e.preventDefault();
    if (!draggedGoalId || !activeBoardId) return;

    setBoards(prev => prev.map(b => {
      if (b.id === activeBoardId) {
        const goal = b.goals.find(g => g.id === draggedGoalId);
        if (!goal) return b;
        
        // Remove from old position and append to end of list with new quarter
        const newGoals = b.goals.filter(g => g.id !== draggedGoalId);
        newGoals.push({ ...goal, quarter });
        return { ...b, goals: newGoals };
      }
      return b;
    }));
    setDraggedGoalId(null);
  };

  const handleDropOnGoal = (e: React.DragEvent, targetId: string, targetQuarter: Quarter) => {
    e.preventDefault();
    e.stopPropagation(); // Stop bubbling to quarter drop
    if (!draggedGoalId || !activeBoardId || draggedGoalId === targetId) return;

    setBoards(prev => prev.map(b => {
      if (b.id === activeBoardId) {
        const goalToMoveIndex = b.goals.findIndex(g => g.id === draggedGoalId);
        if (goalToMoveIndex === -1) return b;
        
        const goalToMove = { ...b.goals[goalToMoveIndex], quarter: targetQuarter };
        
        // Create new array without the moved goal
        const newGoals = [...b.goals];
        newGoals.splice(goalToMoveIndex, 1);
        
        // Find index of the target goal in the modified array
        const targetIndex = newGoals.findIndex(g => g.id === targetId);
        
        // Insert before the target goal
        if (targetIndex !== -1) {
          newGoals.splice(targetIndex, 0, goalToMove);
        } else {
          newGoals.push(goalToMove);
        }
        
        return { ...b, goals: newGoals };
      }
      return b;
    }));
    setDraggedGoalId(null);
  };

  const renderQuarter = (q: Quarter) => {
    const goals = activeBoard?.goals.filter(g => g.quarter === q) || [];
    
    const visibilityClass = (quarterFilter !== 'ALL' && quarterFilter !== q) 
      ? 'hidden md:flex' 
      : 'flex';

    return (
      <div 
        key={q} 
        onDragOver={handleDragOver}
        onDrop={(e) => handleDropOnQuarter(e, q)}
        className={`${visibilityClass} bg-white/60 rounded-3xl p-4 md:p-6 border border-stone-200 shadow-sm flex-col h-full min-h-[200px] sm:min-h-[280px] transition-colors ${draggedGoalId ? 'hover:bg-amber-50/50 hover:border-amber-200' : ''}`}
      >
        <div className="flex items-center justify-between mb-4 pointer-events-none">
          <h4 className="font-black text-slate-800 text-lg">{q}</h4>
          <span className="text-[10px] font-black px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full">
            {goals.length} {goals.length === 1 ? 'Goal' : 'Goals'}
          </span>
        </div>
        <div className="space-y-3 flex-1">
          {goals.map(goal => (
            <div 
              key={goal.id} 
              draggable
              onDragStart={(e) => handleDragStart(e, goal.id)}
              onDrop={(e) => handleDropOnGoal(e, goal.id, q)}
              onDragOver={handleDragOver}
              className={`group bg-white p-3 rounded-2xl border border-stone-100 shadow-sm hover:border-amber-200 transition-all cursor-grab active:cursor-grabbing ${draggedGoalId === goal.id ? 'opacity-40 border-dashed border-slate-400' : ''}`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-1.5 text-slate-300 group-hover:text-slate-400 cursor-grab">
                   <GripVertical size={14} />
                </div>
                <button 
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => { e.stopPropagation(); toggleGoalStatus(goal.id); }}
                  className={`mt-1 shrink-0 w-4 h-4 rounded-full border-2 transition-colors ${
                    goal.status === 'completed' ? 'bg-emerald-500 border-emerald-500' :
                    goal.status === 'in-progress' ? 'bg-amber-400 border-amber-400' : 'border-stone-300'
                  }`}
                />
                <div className="flex-1 min-w-0">
                   <p className={`text-sm font-bold leading-tight break-words ${goal.status === 'completed' ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                    {goal.title}
                  </p>
                  <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest mt-1 block">
                    {goal.status.replace('-', ' ')}
                  </span>
                </div>
                <button 
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => { e.stopPropagation(); deleteProjectGoal(goal.id); }}
                  className="text-slate-300 hover:text-rose-500 p-1 md:opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
          {goals.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center opacity-20 py-8 pointer-events-none">
              <Target size={32} className="text-stone-400" />
              <p className="text-xs font-bold mt-2">Empty</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 md:p-8 flex flex-col h-full overflow-hidden bg-[#FFF8F0]">
      {/* Header & Board Tabs */}
      <div className="shrink-0 mb-6 md:mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <h2 className="text-2xl md:text-3xl font-black flex items-center gap-3 text-slate-800">
            <Layout className="text-amber-500" size={28} />
            Roadmaps
          </h2>
          
          <div className="flex items-center gap-2">
            {!isCreatingBoard && activeBoard && (
               <button 
                onClick={() => deleteBoard(activeBoard.id)}
                className="flex items-center gap-2 px-3 py-2 bg-white border-2 border-stone-200 rounded-xl text-xs md:text-sm font-bold text-slate-400 hover:border-rose-300 hover:text-rose-500 hover:bg-rose-50 transition-all shadow-sm group"
                title="Delete current board"
              >
                <Trash2 size={18} className="group-hover:text-rose-500" />
                <span className="hidden md:inline group-hover:text-rose-500">Delete Board</span>
              </button>
            )}

            {isCreatingBoard ? (
              <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-stone-200 shadow-sm">
                <input
                  autoFocus
                  className="px-3 py-1.5 text-sm outline-none w-32 md:w-48"
                  placeholder="Board name..."
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && createBoard()}
                />
                <button onClick={createBoard} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg">
                  <Plus size={18} />
                </button>
                <button onClick={() => setIsCreatingBoard(false)} className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg">
                  <X size={18} />
                </button>
              </div>
            ) : (
              <button 
                onClick={() => setIsCreatingBoard(true)}
                className="flex items-center gap-2 px-4 py-2 bg-white border-2 border-stone-200 rounded-xl text-sm font-bold text-slate-600 hover:border-amber-300 transition-all shadow-sm"
              >
                <FolderPlus size={18} />
                <span className="hidden sm:inline">New Board</span>
              </button>
            )}
          </div>
        </div>

        {/* Board Tab Scroller */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none mask-fade-right">
           {boards.map(board => {
             const isActive = activeBoardId === board.id;
             return (
               <div
                 key={board.id}
                 className={`relative group flex items-center rounded-2xl border-2 transition-all cursor-pointer select-none ${
                     isActive 
                     ? 'bg-amber-100 border-amber-400 text-amber-800 shadow-md transform scale-105 z-10' 
                     : 'bg-white border-stone-200 text-slate-400 hover:border-amber-200 hover:text-slate-600'
                 }`}
                 onClick={() => setActiveBoardId(board.id)}
               >
                 <div className="flex items-center gap-2 px-4 py-2.5">
                    <Folder size={16} />
                    <span className="text-xs md:text-sm font-black whitespace-nowrap">{board.name}</span>
                 </div>
                 
                 {isActive && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            deleteBoard(board.id);
                        }}
                        className="mr-2 p-1 hover:bg-rose-200 hover:text-rose-600 rounded-full text-amber-800/40 transition-colors"
                        title="Delete this board"
                    >
                        <X size={12} strokeWidth={3} />
                    </button>
                 )}
               </div>
             );
           })}
        </div>
      </div>

      {/* Main Roadmap Area */}
      <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 pb-4">
        {!activeBoard ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 py-12">
             <Briefcase size={64} strokeWidth={1} className="mb-4 opacity-20" />
             <p className="font-bold text-lg mb-4">No boards created yet</p>
             <button 
                onClick={() => setIsCreatingBoard(true)}
                className="flex items-center gap-2 px-6 py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-black shadow-lg shadow-amber-200 transition-all transform hover:scale-105"
             >
                <FolderPlus size={20} />
                Create First Board
             </button>
          </div>
        ) : (
          <div className="flex flex-col gap-6 md:gap-8">
            {/* Add Goal Input */}
            <div className="bg-white p-4 md:p-6 rounded-[32px] border border-stone-200 shadow-sm">
               <div className="flex flex-col sm:flex-row gap-3">
                 <input 
                   className="flex-1 bg-stone-50 border-2 border-stone-100 focus:border-amber-400 rounded-2xl px-5 py-3 md:py-4 outline-none text-slate-700 font-bold placeholder-slate-400"
                   placeholder="Add a milestone..."
                   value={newTitle}
                   onChange={(e) => setNewTitle(e.target.value)}
                   onKeyDown={(e) => e.key === 'Enter' && addProjectGoal()}
                 />
                 <select 
                    value={selectedQuarter}
                    onChange={(e) => setSelectedQuarter(e.target.value as Quarter)}
                    className="bg-stone-50 border-2 border-stone-100 focus:border-amber-400 rounded-2xl px-4 py-3 md:py-4 text-sm font-bold text-slate-700 outline-none cursor-pointer hover:bg-stone-100 transition-colors"
                 >
                    {Object.values(Quarter).map(q => (
                        <option key={q} value={q}>{q}</option>
                    ))}
                 </select>
                 <button 
                    onClick={addProjectGoal}
                    disabled={!newTitle.trim()}
                    className="bg-slate-900 hover:bg-black text-white px-6 md:px-8 py-3 md:py-4 rounded-2xl font-black text-xs md:text-sm shadow-lg disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                 >
                   <Plus size={18} />
                   Add
                 </button>
               </div>
            </div>

            {/* Mobile Filter: Quarters (Hidden on Desktop) */}
            <div className="md:hidden flex items-center gap-2 overflow-x-auto pb-1 -mb-2">
              <Filter size={14} className="text-slate-400 ml-1 shrink-0" />
              <button
                onClick={() => setQuarterFilter('ALL')}
                className={`px-3 py-1.5 rounded-full text-[10px] font-black transition-all border ${
                  quarterFilter === 'ALL'
                    ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                    : 'bg-white text-slate-400 border-stone-200'
                }`}
              >
                All Quarters
              </button>
              {Object.values(Quarter).map(q => (
                <button
                  key={q}
                  onClick={() => setQuarterFilter(q)}
                  className={`px-3 py-1.5 rounded-full text-[10px] font-black transition-all border ${
                    quarterFilter === q
                      ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                      : 'bg-white text-slate-400 border-stone-200'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Quarters Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
               {(Object.values(Quarter)).map(q => renderQuarter(q))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};