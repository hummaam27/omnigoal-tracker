"""
NEWS UPDATE Tab - Streamlit App
================================
Personal AI/Data Engineering News Aggregator for SaaS Builders

PURPOSE: Stay ahead in the AI landscape with curated, actionable content.
Filters for practical, implementable techniques—not theoretical fluff.

RUNNING THE APP:
    cd streamlit_news
    streamlit run news_app.py

CUSTOMIZATION:
    - Edit feeds_config.py to add/remove RSS sources
    - Modify INCLUDE_KEYWORDS to change filtering
    - Action items saved to action_items.json locally
"""

import streamlit as st
import pandas as pd
import json
from datetime import datetime
from pathlib import Path

# Local modules
from rss_fetcher import fetch_all_feeds, filter_articles
from feeds_config import RSS_FEEDS, CATEGORIES, DEFAULT_DISPLAY_LIMIT

# =============================================================================
# PAGE CONFIG
# =============================================================================
st.set_page_config(
    page_title="NEWS UPDATE | OmniGoal",
    page_icon="📡",
    layout="wide",
    initial_sidebar_state="expanded"
)

# =============================================================================
# CUSTOM STYLING - Matches OmniGoal warm orange/rose theme
# =============================================================================
st.markdown("""
<style>
    /* Main background */
    .stApp {
        background-color: #FFF8F0;
    }
    
    /* Cards for articles */
    .article-card {
        background: white;
        border-radius: 12px;
        padding: 16px;
        margin-bottom: 12px;
        border-left: 4px solid #F97316;
        box-shadow: 0 2px 8px rgba(0,0,0,0.05);
    }
    
    .article-title {
        font-size: 16px;
        font-weight: 600;
        color: #1E293B;
        margin-bottom: 8px;
    }
    
    .article-meta {
        font-size: 12px;
        color: #64748B;
        margin-bottom: 8px;
    }
    
    .article-summary {
        font-size: 14px;
        color: #475569;
        line-height: 1.5;
    }
    
    .source-badge {
        display: inline-block;
        background: #FED7AA;
        color: #C2410C;
        padding: 2px 8px;
        border-radius: 12px;
        font-size: 11px;
        font-weight: 500;
    }
    
    /* Action items section */
    .action-section {
        background: linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%);
        border-radius: 12px;
        padding: 20px;
        margin-top: 20px;
    }
    
    /* Sidebar styling */
    section[data-testid="stSidebar"] {
        background-color: white;
    }
    
    /* Metric cards */
    div[data-testid="metric-container"] {
        background: white;
        border-radius: 8px;
        padding: 12px;
        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
</style>
""", unsafe_allow_html=True)

# =============================================================================
# SESSION STATE INITIALIZATION
# =============================================================================
if 'articles_df' not in st.session_state:
    st.session_state.articles_df = pd.DataFrame()
if 'last_fetch' not in st.session_state:
    st.session_state.last_fetch = None
if 'action_items' not in st.session_state:
    # Load saved action items from file
    action_file = Path(__file__).parent / "action_items.json"
    if action_file.exists():
        with open(action_file, 'r') as f:
            st.session_state.action_items = json.load(f)
    else:
        st.session_state.action_items = []

# =============================================================================
# HELPER FUNCTIONS
# =============================================================================

def save_action_items():
    """Persist action items to JSON file."""
    action_file = Path(__file__).parent / "action_items.json"
    with open(action_file, 'w') as f:
        json.dump(st.session_state.action_items, f, indent=2, default=str)


def render_article_card(article: pd.Series):
    """Render a single article as a styled card."""
    date_str = article['date'].strftime('%b %d, %Y') if pd.notna(article['date']) else 'Unknown'
    
    st.markdown(f"""
    <div class="article-card">
        <div class="article-title">{article['title']}</div>
        <div class="article-meta">
            <span class="source-badge">{article['source']}</span>
            &nbsp;•&nbsp; {date_str}
        </div>
        <div class="article-summary">{article['summary'][:300]}{'...' if len(article['summary']) > 300 else ''}</div>
    </div>
    """, unsafe_allow_html=True)
    
    col1, col2 = st.columns([1, 4])
    with col1:
        st.link_button("Read →", article['link'], use_container_width=True)
    with col2:
        if st.button(f"💡 Save Idea", key=f"save_{article['id']}"):
            st.session_state.selected_article = article['title']


# =============================================================================
# SIDEBAR - Filters & Controls
# =============================================================================
with st.sidebar:
    st.image("https://via.placeholder.com/150x50/F97316/FFFFFF?text=OmniGoal", width=150)
    st.markdown("## 📡 NEWS UPDATE")
    st.caption("Curated AI/Data Engineering updates for builders")
    
    st.divider()
    
    # Refresh button
    if st.button("🔄 Refresh Feeds", use_container_width=True, type="primary"):
        with st.spinner("Fetching latest updates..."):
            st.session_state.articles_df = fetch_all_feeds()
            st.session_state.last_fetch = datetime.now()
        st.success(f"✓ Loaded {len(st.session_state.articles_df)} articles")
        st.rerun()
    
    if st.session_state.last_fetch:
        st.caption(f"Last updated: {st.session_state.last_fetch.strftime('%I:%M %p')}")
    
    st.divider()
    
    # Filters
    st.markdown("### 🎯 Filters")
    
    search_query = st.text_input(
        "Search",
        placeholder="e.g., langchain, vector db, tutorial",
        help="Search in titles and summaries"
    )
    
    category_filter = st.selectbox(
        "Category",
        options=list(CATEGORIES.keys()),
        format_func=lambda x: CATEGORIES[x],
        index=0
    )
    
    days_back = st.slider(
        "Show articles from last N days",
        min_value=1,
        max_value=90,
        value=14,
        help="Filter by publication date"
    )
    
    display_limit = st.number_input(
        "Max articles to show",
        min_value=5,
        max_value=100,
        value=DEFAULT_DISPLAY_LIMIT
    )
    
    st.divider()
    
    # Feed sources info
    with st.expander("📋 Active Feeds"):
        for feed in RSS_FEEDS:
            st.markdown(f"**{feed['name']}**")
            st.caption(feed.get('description', ''))

# =============================================================================
# MAIN CONTENT AREA
# =============================================================================

# Header
st.markdown("# 📡 NEWS UPDATE")
st.markdown("*Practical AI & data engineering updates for building SaaS products*")

# Auto-fetch on first load
if st.session_state.articles_df.empty and st.session_state.last_fetch is None:
    with st.spinner("Loading feeds for the first time..."):
        st.session_state.articles_df = fetch_all_feeds()
        st.session_state.last_fetch = datetime.now()

# Apply filters
filtered_df = filter_articles(
    st.session_state.articles_df,
    search_query=search_query,
    category=category_filter,
    days_back=days_back
)

# Metrics row
col1, col2, col3, col4 = st.columns(4)
with col1:
    st.metric("Total Articles", len(st.session_state.articles_df))
with col2:
    st.metric("Filtered Results", len(filtered_df))
with col3:
    sources_count = filtered_df['source'].nunique() if not filtered_df.empty else 0
    st.metric("Sources", sources_count)
with col4:
    action_count = len(st.session_state.action_items)
    st.metric("Action Items", action_count)

st.divider()

# =============================================================================
# ARTICLES DISPLAY - Two view modes
# =============================================================================
view_mode = st.radio(
    "View Mode",
    ["Cards", "Table"],
    horizontal=True,
    label_visibility="collapsed"
)

if filtered_df.empty:
    st.warning("No articles match your filters. Try adjusting the search or date range.")
else:
    if view_mode == "Cards":
        # Card view - more visual
        for idx, article in filtered_df.head(display_limit).iterrows():
            render_article_card(article)
            
    else:
        # Table view - compact, sortable
        display_df = filtered_df.head(display_limit)[['title', 'source', 'date', 'link']].copy()
        display_df['date'] = display_df['date'].dt.strftime('%Y-%m-%d')
        
        st.dataframe(
            display_df,
            column_config={
                "title": st.column_config.TextColumn("Title", width="large"),
                "source": st.column_config.TextColumn("Source", width="small"),
                "date": st.column_config.TextColumn("Date", width="small"),
                "link": st.column_config.LinkColumn("Link", width="small", display_text="Open")
            },
            hide_index=True,
            use_container_width=True
        )

# =============================================================================
# ACTION ITEMS SECTION - Track SaaS ideas inspired by articles
# =============================================================================
st.divider()
st.markdown("## 💡 Action Items")
st.caption("Track SaaS/product ideas inspired by these updates. Tie reading to building!")

# New action item input
col1, col2 = st.columns([4, 1])
with col1:
    # Pre-fill if user clicked "Save Idea" on an article
    default_text = ""
    if 'selected_article' in st.session_state:
        default_text = f"Inspired by: {st.session_state.selected_article}\n\nIdea: "
        del st.session_state.selected_article
    
    new_action = st.text_area(
        "New Action Item",
        value=default_text,
        placeholder="e.g., Build a RAG-powered FAQ bot for my SaaS using LangChain + Pinecone...",
        height=100,
        label_visibility="collapsed"
    )
with col2:
    if st.button("➕ Add", use_container_width=True, type="primary"):
        if new_action.strip():
            st.session_state.action_items.append({
                "text": new_action.strip(),
                "created": datetime.now().isoformat(),
                "status": "pending"
            })
            save_action_items()
            st.success("Added!")
            st.rerun()

# Display existing action items
if st.session_state.action_items:
    for i, item in enumerate(st.session_state.action_items):
        col1, col2, col3 = st.columns([6, 1, 1])
        with col1:
            status_icon = "✅" if item.get('status') == 'done' else "⏳"
            st.markdown(f"{status_icon} {item['text']}")
            st.caption(f"Added: {item['created'][:10]}")
        with col2:
            if item.get('status') != 'done':
                if st.button("✓", key=f"done_{i}", help="Mark done"):
                    st.session_state.action_items[i]['status'] = 'done'
                    save_action_items()
                    st.rerun()
        with col3:
            if st.button("🗑", key=f"del_{i}", help="Delete"):
                st.session_state.action_items.pop(i)
                save_action_items()
                st.rerun()
else:
    st.info("No action items yet. Read an article and note how it could inspire your next SaaS build!")

# =============================================================================
# FOOTER
# =============================================================================
st.divider()
st.caption("""
**How to customize:**
- Edit `feeds_config.py` to add/remove RSS sources
- Modify `INCLUDE_KEYWORDS` to change what gets filtered in
- Action items saved locally to `action_items.json`

*Goal: Financial independence in 5 years through data-driven SaaS products.*
""")
