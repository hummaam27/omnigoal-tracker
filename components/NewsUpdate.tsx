/**
 * NEWS UPDATE Tab - React Component
 * ==================================
 * Curated AI/Data Engineering news aggregator for SaaS builders.
 * Fetches RSS feeds via a CORS proxy and filters for practical, buildable content.
 * 
 * FEEDS ARE NOW CONFIGURABLE VIA UI:
 * - Click "Manage Feeds" to add/remove/toggle RSS sources
 * - Feeds are saved to localStorage for persistence
 * - No code changes needed to customize feeds
 */

import React, { useState, useEffect, useCallback } from 'react';
import { 
  Newspaper, RefreshCw, Search, ExternalLink, Lightbulb, 
  Plus, Check, Trash2, Filter, Clock, Rss, AlertCircle,
  Settings2, X, ToggleLeft, ToggleRight
} from 'lucide-react';

// =============================================================================
// TYPES
// =============================================================================

interface FeedConfig {
  id: string;
  name: string;
  url: string;
  category: 'ai_tools' | 'data_eng' | 'ai_news' | 'saas';
  priority: number;
  description: string;
  enabled: boolean;
}

// =============================================================================
// DEFAULT FEEDS - Used on first load, then managed via UI
// =============================================================================

const DEFAULT_FEEDS: FeedConfig[] = [
  // === HIGH PRIORITY - Daily reads ===
  {
    id: "hf-blog",
    name: "Hugging Face Blog",
    url: "https://huggingface.co/blog/feed.xml",
    category: "ai_tools",
    priority: 1,
    description: "Practical model/tools tutorials, inference APIs, no-code Spaces for prototypes",
    enabled: true
  },
  {
    id: "tds",
    name: "Towards Data Science",
    url: "https://towardsdatascience.com/feed",
    category: "data_eng",
    priority: 1,
    description: "Hands-on Python/ML engineering, ETL + AI pipelines, FastAPI deploys",
    enabled: true
  },
  {
    id: "bens-bites",
    name: "Ben's Bites",
    url: "https://www.bensbites.com/rss",
    category: "ai_tools",
    priority: 1,
    description: "Daily AI tools/tutorials for builders—LlamaIndex, AutoGen, no-code integrations, indie hacker focus",
    enabled: true
  },
  {
    id: "rundown-ai",
    name: "The Rundown AI",
    url: "https://www.therundown.ai/rss",
    category: "ai_news",
    priority: 1,
    description: "Trending tools/projects with 'build with this' angles—startup launches, monetizable clones",
    enabled: true
  },
  {
    id: "ml-mastery",
    name: "Machine Learning Mastery",
    url: "https://machinelearningmastery.com/feed/",
    category: "ai_tools",
    priority: 1,
    description: "Agent-focused posts, step-by-step code, production patterns without heavy frameworks",
    enabled: true
  },
  {
    id: "analytics-vidhya",
    name: "Analytics Vidhya",
    url: "https://www.analyticsvidhya.com/feed/",
    category: "ai_tools",
    priority: 1,
    description: "Agent learning paths, RAG projects, diverse frameworks for SaaS prototypes",
    enabled: true
  },
  {
    id: "assemblyai",
    name: "AssemblyAI Blog",
    url: "https://www.assemblyai.com/blog/rss/",
    category: "ai_tools",
    priority: 1,
    description: "Practical agent builds, voice-enabled agents, tool integration for production",
    enabled: true
  },
  // === MEDIUM PRIORITY - Weekly reads ===
  {
    id: "infoq-ai",
    name: "InfoQ AI/ML & Data Engineering",
    url: "https://www.infoq.com/ai-ml-data-eng/feed/",
    category: "data_eng",
    priority: 2,
    description: "Production tutorials on scaling systems, MLOps, Haystack for RAG, enterprise-to-indie tips",
    enabled: true
  },
  {
    id: "latent-space",
    name: "Latent Space",
    url: "https://www.latent.space/feed",
    category: "ai_tools",
    priority: 2,
    description: "Engineering-focused AI systems, multi-agent, infra alternatives—case studies on scaling to paid products",
    enabled: true
  },
  {
    id: "kdnuggets",
    name: "KDnuggets",
    url: "https://www.kdnuggets.com/feed",
    category: "data_eng",
    priority: 2,
    description: "Tool roundups, career advice, no-code/low-code for quick systems, freelancing/SaaS paths",
    enabled: true
  },
  // === REDDIT FEEDS - Community discussions & practical builds ===
  {
    id: "reddit-ml",
    name: "r/MachineLearning",
    url: "https://www.reddit.com/r/MachineLearning/.rss",
    category: "ai_tools",
    priority: 1,
    description: "ML/AI agents tutorials, framework comparisons (LangChain vs LlamaIndex vs CrewAI), production tips",
    enabled: true
  },
  {
    id: "reddit-localllama",
    name: "r/LocalLLaMA",
    url: "https://www.reddit.com/r/LocalLLaMA/.rss",
    category: "ai_tools",
    priority: 1,
    description: "Running agents/LLMs locally, open-source builds without cloud costs, indie SaaS prototypes",
    enabled: true
  },
  {
    id: "reddit-dataeng",
    name: "r/dataengineering",
    url: "https://www.reddit.com/r/dataengineering/.rss",
    category: "data_eng",
    priority: 1,
    description: "Real pipelines, ETL for AI, scaling systems—turning data workflows into paid tools",
    enabled: true
  },
  {
    id: "reddit-aiagents",
    name: "r/aiagents",
    url: "https://www.reddit.com/r/aiagents/.rss",
    category: "ai_tools",
    priority: 1,
    description: "Dedicated to agents—build guides, multi-agent setups, no-code/low-code options",
    enabled: true
  },
  {
    id: "reddit-langchain",
    name: "r/LangChain",
    url: "https://www.reddit.com/r/LangChain/.rss",
    category: "ai_tools",
    priority: 2,
    description: "Agent/chain-specific, includes alternatives and 'better than LangChain' discussions",
    enabled: false // Disabled by default - enable if needed
  },
  {
    id: "reddit-sideproject",
    name: "r/SideProject",
    url: "https://www.reddit.com/r/SideProject/.rss",
    category: "saas",
    priority: 1,
    description: "Indie hackers sharing AI/SaaS builds, revenue stories, agent prototypes—money-making inspiration",
    enabled: true
  },
  {
    id: "reddit-artificial",
    name: "r/artificial",
    url: "https://www.reddit.com/r/artificial/.rss",
    category: "ai_news",
    priority: 2,
    description: "Broader AI discussions with practical threads on agents/tools",
    enabled: false // Disabled by default - enable if needed
  },
];

const FEEDS_STORAGE_KEY = 'omnigoal_news_feeds';

// Keywords to include - articles must match at least one
const INCLUDE_KEYWORDS = [
  "tutorial", "build", "how to", "guide", "implement",
  "tool", "library", "framework", "api",
  "saas", "product", "deploy", "production", "scale",
  "python", "langchain", "vector", "rag", "agent",
  "llm", "gpt", "embedding", "pipeline", "mlops",
  "database", "streamlit", "fastapi", "docker",
  "data engineering", "etl", "dbt", "snowflake", "airflow",
];

// Keywords to exclude
const EXCLUDE_KEYWORDS = [
  "arxiv", "paper review", "theoretical", "phd", "academic",
];

const CATEGORIES = {
  all: "All Sources",
  ai_tools: "AI Tools & Frameworks",
  data_eng: "Data Engineering",
  ai_news: "AI News",
  saas: "SaaS & Products",
};

// =============================================================================
// TYPES
// =============================================================================

interface Article {
  id: string;
  title: string;
  summary: string;
  link: string;
  date: Date;
  source: string;
  category: string;
}

interface ActionItem {
  id: string;
  text: string;
  createdAt: string;
  status: 'pending' | 'done';
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

const cleanHtml = (text: string): string => {
  if (!text) return "";
  const clean = text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return clean.slice(0, 500);
};

const matchesKeywords = (text: string, keywords: string[]): boolean => {
  if (!keywords.length) return true;
  const textLower = text.toLowerCase();
  return keywords.some(kw => textLower.includes(kw.toLowerCase()));
};

const shouldIncludeArticle = (title: string, summary: string): boolean => {
  const combined = `${title} ${summary}`;
  if (EXCLUDE_KEYWORDS.length && matchesKeywords(combined, EXCLUDE_KEYWORDS)) {
    return false;
  }
  if (!INCLUDE_KEYWORDS.length) return true;
  return matchesKeywords(combined, INCLUDE_KEYWORDS);
};

const parseRssDate = (dateStr: string): Date => {
  try {
    return new Date(dateStr);
  } catch {
    return new Date();
  }
};

const hashString = (str: string): string => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).slice(0, 12);
};

// CORS proxy for fetching RSS feeds from browser
const CORS_PROXY = "https://api.allorigins.win/raw?url=";

// Timeout wrapper for fetch requests (5 seconds max per feed)
const fetchWithTimeout = async (url: string, timeoutMs: number = 5000): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  
  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
};

// Session cache to avoid refetching on tab switches (stored in sessionStorage)
const CACHE_KEY = 'omnigoal_news_cache';
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes

interface CacheData {
  articles: Article[];
  timestamp: number;
}

const getCache = (): CacheData | null => {
  try {
    const cached = sessionStorage.getItem(CACHE_KEY);
    if (!cached) return null;
    const data = JSON.parse(cached) as CacheData;
    if (Date.now() - data.timestamp > CACHE_DURATION_MS) {
      sessionStorage.removeItem(CACHE_KEY);
      return null;
    }
    // Restore Date objects
    data.articles = data.articles.map(a => ({ ...a, date: new Date(a.date) }));
    return data;
  } catch {
    return null;
  }
};

const setCache = (articles: Article[]) => {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ articles, timestamp: Date.now() }));
  } catch {
    // Ignore storage errors
  }
};

const fetchFeed = async (feed: FeedConfig): Promise<Article[]> => {
  try {
    const response = await fetchWithTimeout(CORS_PROXY + encodeURIComponent(feed.url), 8000);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    
    const text = await response.text();
    const parser = new DOMParser();
    const xml = parser.parseFromString(text, "text/xml");
    
    const articles: Article[] = [];
    
    // Handle both RSS and Atom feeds
    const items = xml.querySelectorAll("item, entry");
    
    items.forEach((item, idx) => {
      if (idx >= 5) return; // Reduced to 5 per feed for faster loading
      
      const title = item.querySelector("title")?.textContent || "No Title";
      const link = item.querySelector("link")?.textContent || 
                   item.querySelector("link")?.getAttribute("href") || "";
      const summary = cleanHtml(
        item.querySelector("description, summary, content")?.textContent || ""
      );
      const dateStr = item.querySelector("pubDate, published, updated")?.textContent || "";
      
      if (!shouldIncludeArticle(title, summary)) return;
      
      articles.push({
        id: hashString(link || title),
        title,
        summary,
        link,
        date: parseRssDate(dateStr),
        source: feed.name,
        category: feed.category,
      });
    });
    
    return articles;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      console.warn(`Timeout fetching ${feed.name}`);
    } else {
      console.error(`Failed to fetch ${feed.name}:`, error);
    }
    return [];
  }
};

// =============================================================================
// COMPONENT
// =============================================================================

export const NewsUpdate: React.FC = () => {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastFetch, setLastFetch] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [daysBack, setDaysBack] = useState(14);
  
  // Action items
  const [actionItems, setActionItems] = useState<ActionItem[]>(() => {
    try {
      const saved = localStorage.getItem('omnigoal_news_actions');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [newAction, setNewAction] = useState("");
  const [, setSelectedArticle] = useState<string | null>(null);

  // Configurable feeds - loaded from localStorage
  const [feeds, setFeeds] = useState<FeedConfig[]>(() => {
    try {
      const saved = localStorage.getItem(FEEDS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_FEEDS;
    } catch {
      return DEFAULT_FEEDS;
    }
  });
  const [showFeedManager, setShowFeedManager] = useState(false);
  const [newFeedUrl, setNewFeedUrl] = useState("");
  const [newFeedName, setNewFeedName] = useState("");
  const [newFeedCategory, setNewFeedCategory] = useState<FeedConfig['category']>("ai_tools");

  // Save feeds to localStorage
  useEffect(() => {
    localStorage.setItem(FEEDS_STORAGE_KEY, JSON.stringify(feeds));
  }, [feeds]);

  // Save action items to localStorage
  useEffect(() => {
    localStorage.setItem('omnigoal_news_actions', JSON.stringify(actionItems));
  }, [actionItems]);

  // Fetch all enabled feeds (with caching)
  const fetchAllFeeds = useCallback(async (forceRefresh: boolean = false) => {
    // Check cache first (unless force refresh)
    if (!forceRefresh) {
      const cached = getCache();
      if (cached) {
        setArticles(cached.articles);
        setLastFetch(new Date(cached.timestamp));
        return;
      }
    }
    
    setLoading(true);
    setError(null);
    
    const enabledFeeds = feeds.filter(f => f.enabled);
    
    if (enabledFeeds.length === 0) {
      setError("No feeds enabled. Enable some feeds in Manage Feeds.");
      setLoading(false);
      return;
    }
    
    try {
      const results = await Promise.all(enabledFeeds.map(fetchFeed));
      const allArticles = results.flat();
      
      // Sort by date (newest first)
      allArticles.sort((a: Article, b: Article) => b.date.getTime() - a.date.getTime());
      
      setArticles(allArticles);
      setLastFetch(new Date());
      setCache(allArticles); // Cache the results
      
      if (allArticles.length === 0) {
        setError("No articles matched your filters. Try adjusting keywords or enabling more feeds.");
      }
    } catch (err) {
      setError("Failed to fetch feeds. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  }, [feeds]);

  // Feed management functions
  const toggleFeed = (id: string) => {
    setFeeds(prev => prev.map(feed => 
      feed.id === id ? { ...feed, enabled: !feed.enabled } : feed
    ));
  };

  const deleteFeed = (id: string) => {
    setFeeds(prev => prev.filter(feed => feed.id !== id));
  };

  const addFeed = () => {
    if (!newFeedUrl.trim() || !newFeedName.trim()) return;
    
    const newFeed: FeedConfig = {
      id: `custom-${Date.now()}`,
      name: newFeedName.trim(),
      url: newFeedUrl.trim(),
      category: newFeedCategory,
      priority: 2,
      description: "Custom feed",
      enabled: true,
    };
    
    setFeeds(prev => [...prev, newFeed]);
    setNewFeedUrl("");
    setNewFeedName("");
  };

  const resetToDefaults = () => {
    if (confirm("Reset all feeds to defaults? Your custom feeds will be removed.")) {
      setFeeds(DEFAULT_FEEDS);
    }
  };

  // Auto-fetch on mount
  useEffect(() => {
    fetchAllFeeds();
  }, [fetchAllFeeds]);

  // Filter articles
  const filteredArticles = articles.filter(article => {
    // Date filter
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - daysBack);
    if (article.date < cutoff) return false;
    
    // Category filter
    if (categoryFilter !== "all" && article.category !== categoryFilter) return false;
    
    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      if (!article.title.toLowerCase().includes(query) && 
          !article.summary.toLowerCase().includes(query)) {
        return false;
      }
    }
    
    return true;
  });

  // Action item handlers
  const addActionItem = () => {
    if (!newAction.trim()) return;
    
    const item: ActionItem = {
      id: Date.now().toString(),
      text: newAction.trim(),
      createdAt: new Date().toISOString(),
      status: 'pending',
    };
    
    setActionItems(prev => [item, ...prev]);
    setNewAction("");
    setSelectedArticle(null);
  };

  const toggleActionItem = (id: string) => {
    setActionItems(prev => prev.map(item => 
      item.id === id ? { ...item, status: item.status === 'done' ? 'pending' : 'done' } : item
    ));
  };

  const deleteActionItem = (id: string) => {
    setActionItems(prev => prev.filter(item => item.id !== id));
  };

  const saveIdea = (articleTitle: string) => {
    setNewAction(`Inspired by: ${articleTitle}\n\nIdea: `);
    setSelectedArticle(articleTitle);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-tr from-orange-400 to-amber-400 rounded-2xl flex items-center justify-center shadow-lg">
            <Newspaper className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">NEWS UPDATE</h1>
            <p className="text-sm text-slate-500">Curated AI & data engineering updates for builders</p>
          </div>
        </div>
        
        <div className="flex gap-2">
          <button
            onClick={() => setShowFeedManager(!showFeedManager)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-xl hover:bg-slate-200 transition-all"
          >
            <Settings2 size={18} />
            Manage Feeds
          </button>
          <button
            onClick={() => fetchAllFeeds(true)}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-xl hover:bg-orange-600 disabled:opacity-50 transition-all shadow-md"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            {loading ? 'Fetching...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Feed Manager Panel */}
      {showFeedManager && (
        <div className="bg-white rounded-2xl p-6 mb-6 shadow-lg border border-stone-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Rss size={20} className="text-orange-500" />
              Manage RSS Feeds
            </h2>
            <div className="flex gap-2">
              <button
                onClick={resetToDefaults}
                className="text-xs px-3 py-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-all"
              >
                Reset to Defaults
              </button>
              <button
                onClick={() => setShowFeedManager(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Add New Feed */}
          <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 mb-4">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Add New Feed</h3>
            <div className="flex flex-wrap gap-3">
              <input
                type="text"
                placeholder="Feed Name (e.g., My Blog)"
                value={newFeedName}
                onChange={(e) => setNewFeedName(e.target.value)}
                className="flex-1 min-w-[150px] px-3 py-2 border border-orange-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
              />
              <input
                type="text"
                placeholder="RSS URL (e.g., https://example.com/feed)"
                value={newFeedUrl}
                onChange={(e) => setNewFeedUrl(e.target.value)}
                className="flex-[2] min-w-[250px] px-3 py-2 border border-orange-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
              />
              <select
                value={newFeedCategory}
                onChange={(e) => setNewFeedCategory(e.target.value as FeedConfig['category'])}
                className="px-3 py-2 border border-orange-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
              >
                <option value="ai_tools">AI Tools</option>
                <option value="data_eng">Data Engineering</option>
                <option value="ai_news">AI News</option>
                <option value="saas">SaaS</option>
              </select>
              <button
                onClick={addFeed}
                disabled={!newFeedName.trim() || !newFeedUrl.trim()}
                className="px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center gap-1"
              >
                <Plus size={16} />
                Add
              </button>
            </div>
          </div>

          {/* Feed List */}
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {feeds.map(feed => (
              <div
                key={feed.id}
                className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                  feed.enabled 
                    ? 'bg-white border-stone-200' 
                    : 'bg-slate-50 border-slate-200 opacity-60'
                }`}
              >
                <button
                  onClick={() => toggleFeed(feed.id)}
                  className={`flex-shrink-0 transition-colors ${
                    feed.enabled ? 'text-emerald-500' : 'text-slate-300'
                  }`}
                >
                  {feed.enabled ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-800 truncate">{feed.name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      feed.priority === 1 
                        ? 'bg-orange-100 text-orange-700' 
                        : 'bg-slate-100 text-slate-600'
                    }`}>
                      {feed.priority === 1 ? 'High' : 'Medium'}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">
                      {CATEGORIES[feed.category] || feed.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 truncate">{feed.url}</p>
                </div>
                <button
                  onClick={() => deleteFeed(feed.id)}
                  className="flex-shrink-0 p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-stone-100 text-xs text-slate-400">
            <strong>{feeds.filter(f => f.enabled).length}</strong> of <strong>{feeds.length}</strong> feeds enabled
            &nbsp;•&nbsp; Changes auto-save to browser storage
          </div>
        </div>
      )}

      {/* Stats Row */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
          <div className="text-2xl font-bold text-slate-800">{articles.length}</div>
          <div className="text-xs text-slate-500">Total Articles</div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
          <div className="text-2xl font-bold text-orange-600">{filteredArticles.length}</div>
          <div className="text-xs text-slate-500">Filtered Results</div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
          <div className="text-2xl font-bold text-slate-800">
            {new Set(filteredArticles.map(a => a.source)).size}
          </div>
          <div className="text-xs text-slate-500">Sources</div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
          <div className="text-2xl font-bold text-amber-600">{actionItems.length}</div>
          <div className="text-xs text-slate-500">Action Items</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 mb-6 shadow-sm border border-stone-100">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search articles..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-300"
              />
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-slate-400" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-300"
            >
              {Object.entries(CATEGORIES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          
          <div className="flex items-center gap-2">
            <Clock size={18} className="text-slate-400" />
            <select
              value={daysBack}
              onChange={(e) => setDaysBack(Number(e.target.value))}
              className="px-3 py-2 border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-300"
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </div>
        </div>
        
        {lastFetch && (
          <div className="mt-2 text-xs text-slate-400">
            Last updated: {lastFetch.toLocaleTimeString()}
          </div>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex items-center gap-3">
          <AlertCircle className="text-amber-500" size={20} />
          <span className="text-amber-700">{error}</span>
        </div>
      )}

      {/* Articles Grid - Card Layout */}
      {loading && articles.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <RefreshCw size={32} className="animate-spin mx-auto mb-4" />
          <p>Fetching latest updates...</p>
        </div>
      ) : filteredArticles.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <Rss size={32} className="mx-auto mb-4" />
          <p>No articles match your filters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
          {filteredArticles.slice(0, 21).map(article => (
            <div
              key={article.id}
              className="bg-white rounded-2xl p-5 shadow-sm border border-stone-100 hover:shadow-lg hover:border-orange-200 transition-all flex flex-col group"
            >
              {/* Source Badge */}
              <div className="flex items-center justify-between mb-3">
                <span className="bg-gradient-to-r from-orange-100 to-amber-100 text-orange-700 px-3 py-1 rounded-full text-xs font-semibold">
                  {article.source}
                </span>
                <span className="text-xs text-slate-400">
                  {article.date.toLocaleDateString()}
                </span>
              </div>
              
              {/* Title */}
              <h3 className="font-bold text-slate-800 mb-2 line-clamp-2 group-hover:text-orange-600 transition-colors">
                {article.title}
              </h3>
              
              {/* Summary */}
              <p className="text-sm text-slate-500 mb-4 line-clamp-3 flex-1">
                {article.summary || "No summary available"}
              </p>
              
              {/* Actions */}
              <div className="flex gap-2 mt-auto pt-3 border-t border-stone-100">
                <a
                  href={article.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 text-white rounded-xl text-sm font-medium hover:bg-slate-700 transition-all"
                >
                  <ExternalLink size={14} />
                  Read
                </a>
                <button
                  onClick={() => saveIdea(article.title)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-100 text-amber-700 rounded-xl text-sm font-medium hover:bg-amber-200 transition-all"
                >
                  <Lightbulb size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Action Items Section */}
      <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-2xl p-6 border border-orange-100">
        <div className="flex items-center gap-2 mb-4">
          <Lightbulb className="text-amber-500" size={24} />
          <h2 className="text-lg font-bold text-slate-800">Action Items</h2>
          <span className="text-sm text-slate-500">— Track SaaS ideas inspired by these updates</span>
        </div>
        
        {/* New action input */}
        <div className="flex gap-2 mb-4">
          <textarea
            value={newAction}
            onChange={(e) => setNewAction(e.target.value)}
            placeholder="e.g., Build a RAG-powered FAQ bot for my SaaS using LangChain + Pinecone..."
            className="flex-1 px-4 py-3 border border-orange-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-300 resize-none"
            rows={2}
          />
          <button
            onClick={addActionItem}
            disabled={!newAction.trim()}
            className="px-4 py-2 bg-orange-500 text-white rounded-xl hover:bg-orange-600 disabled:opacity-50 transition-all self-end"
          >
            <Plus size={20} />
          </button>
        </div>
        
        {/* Action items list */}
        <div className="space-y-2">
          {actionItems.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-4">
              No action items yet. Read an article and note how it could inspire your next SaaS build!
            </p>
          ) : (
            actionItems.map(item => (
              <div
                key={item.id}
                className={`flex items-start gap-3 p-3 rounded-xl ${
                  item.status === 'done' ? 'bg-emerald-50' : 'bg-white'
                }`}
              >
                <button
                  onClick={() => toggleActionItem(item.id)}
                  className={`mt-1 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                    item.status === 'done' 
                      ? 'bg-emerald-500 border-emerald-500 text-white' 
                      : 'border-slate-300 hover:border-orange-400'
                  }`}
                >
                  {item.status === 'done' && <Check size={12} />}
                </button>
                <div className="flex-1">
                  <p className={`text-sm ${item.status === 'done' ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                    {item.text}
                  </p>
                  <span className="text-xs text-slate-400">
                    {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <button
                  onClick={() => deleteActionItem(item.id)}
                  className="text-slate-300 hover:text-rose-500 transition-all"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-6 text-xs text-slate-400 text-center">
        <p>
          <strong>How to customize:</strong> Edit RSS_FEEDS and INCLUDE_KEYWORDS in NewsUpdate.tsx
        </p>
        <p className="mt-1">
          Goal: Financial independence in 5 years through data-driven SaaS products.
        </p>
      </div>
    </div>
  );
};
