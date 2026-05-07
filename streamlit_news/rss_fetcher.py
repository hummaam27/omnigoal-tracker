"""
RSS Feed Fetcher Module
=======================
Handles fetching, parsing, and filtering RSS feeds.
Modular design - import this into your Streamlit app.

EXTENDING THIS MODULE:
- To add new data sources (e.g., X/Twitter API, Reddit):
  1. Create a new function like fetch_from_x() 
  2. Return data in same format: list of dicts with title, summary, link, date, source
  3. Call it alongside fetch_all_feeds() in your app
"""

import feedparser
import pandas as pd
from datetime import datetime, timedelta
from typing import List, Dict, Optional
import re
import hashlib

from feeds_config import (
    RSS_FEEDS, 
    INCLUDE_KEYWORDS, 
    EXCLUDE_KEYWORDS,
    MAX_ITEMS_PER_FEED,
    CACHE_DURATION_MINUTES
)


def parse_date(entry: dict) -> datetime:
    """
    Extract and parse publication date from feed entry.
    Handles multiple date formats common in RSS/Atom feeds.
    """
    date_fields = ['published_parsed', 'updated_parsed', 'created_parsed']
    
    for field in date_fields:
        if hasattr(entry, field) and getattr(entry, field):
            try:
                time_struct = getattr(entry, field)
                return datetime(*time_struct[:6])
            except (TypeError, ValueError):
                continue
    
    # Fallback to current time if no date found
    return datetime.now()


def clean_html(text: str) -> str:
    """Remove HTML tags from text for clean display."""
    if not text:
        return ""
    clean = re.sub(r'<[^>]+>', '', text)
    clean = re.sub(r'\s+', ' ', clean).strip()
    return clean[:500]  # Limit summary length


def matches_keywords(text: str, keywords: List[str]) -> bool:
    """Check if text contains any of the keywords (case-insensitive)."""
    if not keywords:
        return True  # No filter = include all
    text_lower = text.lower()
    return any(kw.lower() in text_lower for kw in keywords)


def should_include_article(title: str, summary: str) -> bool:
    """
    Determine if article passes keyword filters.
    Must match at least one INCLUDE keyword and no EXCLUDE keywords.
    """
    combined_text = f"{title} {summary}"
    
    # Check exclusions first
    if EXCLUDE_KEYWORDS and matches_keywords(combined_text, EXCLUDE_KEYWORDS):
        return False
    
    # Check inclusions (if no include keywords, include all)
    if not INCLUDE_KEYWORDS:
        return True
    
    return matches_keywords(combined_text, INCLUDE_KEYWORDS)


def fetch_single_feed(feed_config: dict) -> List[Dict]:
    """
    Fetch and parse a single RSS feed.
    
    Args:
        feed_config: Dict with 'name', 'url', 'category', 'priority'
    
    Returns:
        List of article dicts with standardized fields
    """
    articles = []
    
    try:
        feed = feedparser.parse(feed_config['url'])
        
        if feed.bozo and not feed.entries:
            print(f"⚠️ Error fetching {feed_config['name']}: {feed.bozo_exception}")
            return []
        
        for entry in feed.entries[:MAX_ITEMS_PER_FEED]:
            title = entry.get('title', 'No Title')
            summary = clean_html(entry.get('summary', entry.get('description', '')))
            
            # Apply keyword filtering
            if not should_include_article(title, summary):
                continue
            
            article = {
                'title': title,
                'summary': summary,
                'link': entry.get('link', ''),
                'date': parse_date(entry),
                'source': feed_config['name'],
                'category': feed_config.get('category', 'general'),
                'priority': feed_config.get('priority', 2),
                # Unique ID for tracking read/saved status
                'id': hashlib.md5(entry.get('link', title).encode()).hexdigest()[:12]
            }
            articles.append(article)
            
    except Exception as e:
        print(f"❌ Failed to fetch {feed_config['name']}: {e}")
    
    return articles


def fetch_all_feeds(feeds: List[dict] = None) -> pd.DataFrame:
    """
    Fetch all configured RSS feeds and return as DataFrame.
    
    Args:
        feeds: Optional list of feed configs. Uses RSS_FEEDS from config if None.
    
    Returns:
        DataFrame with columns: title, summary, link, date, source, category, priority, id
    """
    if feeds is None:
        feeds = RSS_FEEDS
    
    all_articles = []
    
    for feed_config in feeds:
        print(f"📡 Fetching: {feed_config['name']}...")
        articles = fetch_single_feed(feed_config)
        all_articles.extend(articles)
        print(f"   ✓ Got {len(articles)} relevant articles")
    
    if not all_articles:
        return pd.DataFrame(columns=['title', 'summary', 'link', 'date', 'source', 'category', 'priority', 'id'])
    
    df = pd.DataFrame(all_articles)
    
    # Sort by date (newest first), then by priority
    df = df.sort_values(['date', 'priority'], ascending=[False, True])
    
    return df


def filter_articles(
    df: pd.DataFrame,
    search_query: str = "",
    category: str = "all",
    days_back: int = 30
) -> pd.DataFrame:
    """
    Filter articles DataFrame by search query, category, and date range.
    
    Args:
        df: Articles DataFrame
        search_query: Text to search in title/summary
        category: Category filter ('all' for no filter)
        days_back: Only show articles from last N days
    
    Returns:
        Filtered DataFrame
    """
    if df.empty:
        return df
    
    filtered = df.copy()
    
    # Date filter
    cutoff_date = datetime.now() - timedelta(days=days_back)
    filtered = filtered[filtered['date'] >= cutoff_date]
    
    # Category filter
    if category and category != "all":
        filtered = filtered[filtered['category'] == category]
    
    # Search filter
    if search_query:
        query_lower = search_query.lower()
        mask = (
            filtered['title'].str.lower().str.contains(query_lower, na=False) |
            filtered['summary'].str.lower().str.contains(query_lower, na=False)
        )
        filtered = filtered[mask]
    
    return filtered


# =============================================================================
# FUTURE EXTENSION: Add other data sources here
# =============================================================================

def fetch_from_x_api(query: str, bearer_token: str) -> List[Dict]:
    """
    PLACEHOLDER: Fetch from X/Twitter API for real-time tech updates.
    
    To implement:
    1. pip install tweepy
    2. Get API bearer token from developer.twitter.com
    3. Search for tweets from accounts like @kaborachy, @langaborain
    
    Example implementation:
    ```
    import tweepy
    client = tweepy.Client(bearer_token=bearer_token)
    tweets = client.search_recent_tweets(query=query, max_results=10)
    return [{'title': t.text[:100], 'summary': t.text, ...} for t in tweets.data]
    ```
    """
    pass  # Implement when ready


def fetch_from_reddit(subreddit: str = "MachineLearning") -> List[Dict]:
    """
    PLACEHOLDER: Fetch from Reddit for community discussions.
    
    To implement:
    1. pip install praw
    2. Create Reddit app at reddit.com/prefs/apps
    3. Fetch hot/top posts from relevant subreddits
    """
    pass  # Implement when ready
