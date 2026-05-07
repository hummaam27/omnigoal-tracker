# 📡 NEWS UPDATE Tab

Curated AI/Data Engineering news aggregator for SaaS builders. Part of the OmniGoal Tracker.

## Quick Start

```bash
cd streamlit_news
pip install -r requirements.txt
streamlit run news_app.py
```

App opens at `http://localhost:8501`

## File Structure

```
streamlit_news/
├── news_app.py        # Main Streamlit app
├── rss_fetcher.py     # RSS fetching/filtering logic
├── feeds_config.py    # ⚙️ EDIT THIS to customize feeds
├── requirements.txt   # Python dependencies
├── action_items.json  # Your saved ideas (auto-created)
└── README.md
```

## Customization

### Adding/Removing RSS Feeds

Edit `feeds_config.py`:

```python
RSS_FEEDS = [
    {
        "name": "Your New Feed",
        "url": "https://example.com/feed.xml",
        "category": "ai_tools",  # or: data_eng, ai_news, saas
        "priority": 1,           # 1=high, 2=medium, 3=low
        "description": "What this feed covers"
    },
    # ... existing feeds
]
```

### Changing Keyword Filters

In `feeds_config.py`, modify:

```python
INCLUDE_KEYWORDS = [
    "tutorial", "build", "saas", "tool",  # Add your terms
]

EXCLUDE_KEYWORDS = [
    "arxiv", "theoretical",  # Filter out academic content
]
```

Set `INCLUDE_KEYWORDS = []` to disable filtering (show all articles).

### Adding New Data Sources (X, Reddit, etc.)

See placeholder functions in `rss_fetcher.py`:
- `fetch_from_x_api()` - Twitter/X integration
- `fetch_from_reddit()` - Reddit subreddit scraping

## Features

| Feature | Description |
|---------|-------------|
| RSS Aggregation | Pulls from 5+ curated sources |
| Keyword Filtering | Auto-filters for practical, buildable content |
| Search | Real-time search across titles/summaries |
| Category Filter | Filter by ai_tools, data_eng, etc. |
| Date Range | Show articles from last N days |
| Card/Table Views | Switch between visual and compact modes |
| Action Items | Save SaaS ideas inspired by articles |

## Goal Alignment

This tool supports the 5-year financial independence goal by:
1. **Filtering noise** - Only practical, implementable content
2. **Tracking ideas** - Action Items tie reading to building
3. **Staying current** - Know what tools/techniques to leverage

## Troubleshooting

**Feeds not loading?**
- Check internet connection
- Some feeds may block requests; try different sources
- Run `python -c "import feedparser; print(feedparser.parse('URL'))"` to test

**Missing articles?**
- Keyword filters may be too strict; edit `INCLUDE_KEYWORDS`
- Increase `days_back` slider in the UI

---
*Built for Hummaam's OmniGoal Tracker - Annapolis, MD*
