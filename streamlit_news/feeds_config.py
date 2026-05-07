"""
RSS Feed Configuration for NEWS UPDATE Tab
===========================================
HOW TO UPDATE FEEDS:
1. Add new feeds: Append a dict to RSS_FEEDS list with 'name', 'url', 'category'
2. Remove feeds: Delete or comment out the dict entry
3. Categories help organize sources (e.g., 'ai_tools', 'data_eng', 'saas')

Each feed entry:
- name: Display name for the source
- url: RSS/Atom feed URL
- category: For filtering (customize as needed)
- priority: 1=high, 2=medium, 3=low (affects sort order)
"""

# =============================================================================
# RSS FEEDS - Edit this list to add/remove sources
# =============================================================================
RSS_FEEDS = [
    {
        "name": "Hugging Face Blog",
        "url": "https://huggingface.co/blog/feed.xml",
        "category": "ai_tools",
        "priority": 1,
        "description": "Practical ML tools, model releases, tutorials"
    },
    {
        "name": "Towards Data Science",
        "url": "https://towardsdatascience.com/feed",
        "category": "data_eng",
        "priority": 1,
        "description": "Data science tutorials, ML engineering, Python"
    },
    {
        "name": "KDnuggets",
        "url": "https://www.kdnuggets.com/feed",
        "category": "data_eng",
        "priority": 2,
        "description": "Data science news, tools, career advice"
    },
    {
        "name": "LangChain Blog",
        "url": "https://blog.langchain.dev/rss/",
        "category": "ai_tools",
        "priority": 1,
        "description": "LLM agents, chains, RAG tutorials"
    },
    {
        "name": "The Batch (DeepLearning.AI)",
        "url": "https://www.deeplearning.ai/the-batch/feed/",
        "category": "ai_news",
        "priority": 2,
        "description": "Weekly AI news digest from Andrew Ng"
    },
]

# =============================================================================
# KEYWORD FILTERS - Articles must contain at least one keyword to be included
# Set to empty list [] to disable filtering
# =============================================================================
INCLUDE_KEYWORDS = [
    # Practical building keywords
    "tutorial", "build", "how to", "guide", "implement",
    "tool", "library", "framework", "api",
    # Product/SaaS relevant
    "saas", "product", "deploy", "production", "scale",
    "startup", "indie", "monetize",
    # Tech stack keywords
    "python", "langchain", "vector", "rag", "agent",
    "llm", "gpt", "embedding", "pipeline", "mlops",
    "database", "streamlit", "fastapi", "docker",
    # Data engineering
    "data engineering", "etl", "dbt", "snowflake", "airflow",
]

# Keywords to exclude (filter out theoretical/research-heavy content)
EXCLUDE_KEYWORDS = [
    "arxiv", "paper review", "theoretical", "phd",
    "academic", "research grant",
]

# =============================================================================
# DISPLAY SETTINGS
# =============================================================================
MAX_ITEMS_PER_FEED = 10  # Limit items fetched per source
DEFAULT_DISPLAY_LIMIT = 20  # Default items shown in UI
CACHE_DURATION_MINUTES = 30  # How long to cache feed data

# Categories for filtering in UI
CATEGORIES = {
    "all": "All Sources",
    "ai_tools": "AI Tools & Frameworks",
    "data_eng": "Data Engineering",
    "ai_news": "AI News",
    "saas": "SaaS & Products",
}
