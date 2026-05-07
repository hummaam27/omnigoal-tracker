import React, { useState, useEffect } from 'react';
import { LearningTopic } from '../types';
import { Plus, Check, Trash2, BookOpen } from 'lucide-react';

interface LearningGoalsProps {
  topics: LearningTopic[];
  setTopics: React.Dispatch<React.SetStateAction<LearningTopic[]>>;
}

export const LearningGoals: React.FC<LearningGoalsProps> = ({ topics, setTopics }) => {
  const [newTopicInput, setNewTopicInput] = useState('');
  const [newItemInputs, setNewItemInputs] = useState<{[key: string]: string}>({});
  const [activeTopicId, setActiveTopicId] = useState<string>('');

  // Ensure an active topic is selected on load or when topics change
  useEffect(() => {
    if (topics.length > 0) {
      // If currently active topic no longer exists (deleted), or none selected, pick the first one
      if (!activeTopicId || !topics.find(t => t.id === activeTopicId)) {
        setActiveTopicId(topics[0].id);
      }
    }
  }, [topics, activeTopicId]);

  const addTopic = (title: string, items: string[] = []) => {
    const newTopic: LearningTopic = {
      id: crypto.randomUUID(),
      title: title,
      items: items.map(i => ({
        id: crypto.randomUUID(),
        title: i,
        completed: false
      }))
    };
    setTopics([...topics, newTopic]);
    setActiveTopicId(newTopic.id); // Switch to new topic immediately
  };

  const handleManualAddTopic = () => {
    if (!newTopicInput.trim()) return;
    addTopic(newTopicInput);
    setNewTopicInput('');
  };

  const deleteTopic = (topicId: string) => {
    setTopics(topics.filter(t => t.id !== topicId));
  };

  const updateTopicTitle = (topicId: string, newTitle: string) => {
    setTopics(topics.map(t => t.id === topicId ? { ...t, title: newTitle } : t));
  };

  const addItemToTopic = (topicId: string) => {
    const title = newItemInputs[topicId];
    if (!title?.trim()) return;
    
    setTopics(topics.map(t => {
      if (t.id === topicId) {
        return {
          ...t,
          items: [...t.items, { id: crypto.randomUUID(), title: title, completed: false }]
        };
      }
      return t;
    }));
    setNewItemInputs({ ...newItemInputs, [topicId]: '' });
  };

  const toggleItem = (topicId: string, itemId: string) => {
    setTopics(topics.map(t => {
      if (t.id === topicId) {
        return {
          ...t,
          items: t.items.map(i => i.id === itemId ? { ...i, completed: !i.completed } : i)
        };
      }
      return t;
    }));
  };

  const deleteItem = (topicId: string, itemId: string) => {
    setTopics(topics.map(t => {
      if (t.id === topicId) {
        return {
          ...t,
          items: t.items.filter(i => i.id !== itemId)
        };
      }
      return t;
    }));
  };

  return (
    <div className="h-full flex flex-col bg-[#FFF8F0] text-slate-700 overflow-hidden">
      {/* Header Area */}
      <div className="p-4 md:p-8 pb-4 shrink-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
          <h2 className="text-2xl md:text-3xl font-extrabold flex items-center gap-3 text-slate-800">
            <BookOpen className="text-violet-500" size={28} />
            Learning Stacks
          </h2>
          <div className="w-full md:w-auto">
             <div className="relative">
                <input
                  type="text"
                  value={newTopicInput}
                  onChange={(e) => setNewTopicInput(e.target.value)}
                  placeholder="Create topic..."
                  className="w-full bg-white border-2 border-stone-200 rounded-xl pl-4 pr-16 md:pr-16 py-2.5 md:py-3 focus:outline-none focus:border-violet-400 md:w-96 transition-all shadow-sm text-slate-800 placeholder-slate-400 font-medium"
                  onKeyDown={(e) => e.key === 'Enter' && handleManualAddTopic()}
                />
                <div className="absolute right-1.5 top-1.5 flex gap-1">
                  <button
                    onClick={handleManualAddTopic}
                    disabled={!newTopicInput}
                    className="p-1.5 md:p-2 bg-stone-100 hover:bg-stone-200 border border-stone-200 rounded-lg text-slate-600 transition-colors"
                  >
                    <Plus size={18} />
                  </button>
                </div>
             </div>
          </div>
        </div>

        {/* Mobile Tabs (Scrollable list, single selection) */}
        {topics.length > 0 && (
          <div className="md:hidden flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none mb-2 mask-fade-right">
            {topics.map(t => (
              <button
                key={t.id}
                onClick={() => setActiveTopicId(t.id)}
                className={`px-4 py-2 rounded-full text-xs font-black transition-all border whitespace-nowrap max-w-[160px] truncate ${
                  activeTopicId === t.id
                    ? 'bg-violet-500 text-white border-violet-500 shadow-md transform scale-105'
                    : 'bg-white text-slate-400 border-stone-200'
                }`}
              >
                {t.title}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Content Area */}
      {/* Mobile: Vertical scroll, single column. Desktop: Horizontal scroll, multi-column. */}
      <div className="flex-1 p-4 md:p-8 pt-0 custom-scrollbar md:overflow-x-auto md:overflow-y-hidden overflow-y-auto overflow-x-hidden">
        <div className="flex flex-col md:flex-row gap-4 md:gap-8 h-full md:items-start w-full">
          
          {topics.map((topic) => {
            // Mobile: Only render active topic. Desktop: Render all.
            // Using CSS class to toggle visibility ensures smooth transitions if resized.
            const visibilityClass = (topic.id === activeTopicId) ? 'flex' : 'hidden md:flex';
            
            return (
              <div key={topic.id} className={`${visibilityClass} w-full md:w-80 flex-shrink-0 bg-white border border-stone-200 rounded-2xl flex-col md:max-h-full min-h-[50vh] shadow-md hover:shadow-lg hover:border-violet-200 transition-all`}>
                {/* Column Header */}
                <div className="p-4 border-b border-stone-100 flex items-center justify-between gap-2 bg-orange-50/50 rounded-t-2xl">
                   <input 
                      className="bg-transparent font-bold text-base md:text-lg text-slate-800 focus:bg-white focus:ring-2 focus:ring-violet-200 rounded px-1 outline-none w-full placeholder-slate-400"
                      value={topic.title}
                      onChange={(e) => updateTopicTitle(topic.id, e.target.value)}
                   />
                   <button 
                     onClick={() => deleteTopic(topic.id)}
                     className="text-slate-400 hover:text-rose-500 transition-colors p-1"
                   >
                     <Trash2 size={16} />
                   </button>
                </div>

                {/* Items List */}
                <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-3 custom-scrollbar">
                   {topic.items.map(item => (
                     <div key={item.id} className="group flex items-start gap-3 bg-white p-3 rounded-xl border border-stone-200 shadow-sm hover:border-violet-300 transition-all">
                        <button
                          onClick={() => toggleItem(topic.id, item.id)}
                          className={`mt-0.5 shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                            item.completed 
                              ? 'bg-violet-500 border-violet-500 text-white' 
                              : 'border-slate-300 hover:border-violet-500 bg-slate-50'
                          }`}
                        >
                          {item.completed && <Check size={12} strokeWidth={4} />}
                        </button>
                        <span className={`text-sm font-medium leading-relaxed flex-1 ${item.completed ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                          {item.title}
                        </span>
                        <button 
                          onClick={() => deleteItem(topic.id, item.id)}
                          className="text-slate-300 hover:text-rose-500 md:opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 size={14} />
                        </button>
                     </div>
                   ))}
                   {topic.items.length === 0 && (
                     <div className="text-center text-slate-400 text-xs md:text-sm py-8 italic bg-stone-50 rounded-xl m-2 border border-dashed border-stone-200">
                       No items yet
                     </div>
                   )}
                </div>

                {/* Add Item Footer */}
                <div className="p-4 pt-2 border-t border-stone-100">
                   <div className="relative">
                     <input
                       type="text"
                       value={newItemInputs[topic.id] || ''}
                       onChange={(e) => setNewItemInputs({ ...newItemInputs, [topic.id]: e.target.value })}
                       placeholder="Add item..."
                       className="w-full bg-slate-50 border border-slate-200 hover:bg-white hover:border-slate-300 focus:bg-white focus:border-violet-400 rounded-xl px-4 py-2.5 md:py-3 text-sm outline-none transition-all pr-10 text-slate-700 font-medium"
                       onKeyDown={(e) => e.key === 'Enter' && addItemToTopic(topic.id)}
                     />
                     <button
                       onClick={() => addItemToTopic(topic.id)}
                       className="absolute right-2 top-2 p-1.5 text-slate-400 hover:text-violet-600 hover:bg-violet-100 rounded-lg transition-colors"
                     >
                       <Plus size={16} />
                     </button>
                   </div>
                </div>
              </div>
            );
          })}

          {/* New Column Placeholder - Hidden on mobile, visible on desktop */}
          <div className="hidden md:flex w-40 md:w-80 flex-shrink-0 h-40 border-2 border-dashed border-stone-300 rounded-2xl flex-col gap-2 items-center justify-center text-slate-500 bg-white/40 hover:bg-white/60 transition-colors">
             <Plus size={24} className="md:size-32 text-slate-400" />
             <span className="text-[10px] md:text-sm font-bold">New stack</span>
          </div>

        </div>
      </div>
    </div>
  );
};