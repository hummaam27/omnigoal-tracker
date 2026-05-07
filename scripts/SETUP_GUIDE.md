# Automated Fitbit Sync Setup Guide

This guide will help you set up fully automated daily Fitbit data syncing using GitHub Actions.

## Overview

The system works like this:
1. **GitHub Actions** runs a Python script daily at 6 AM UTC
2. The script fetches your Fitbit data via their API
3. Data is uploaded directly to your **Supabase** database
4. Your OmniGoal app reads from Supabase to display health metrics

No local machine required after initial setup!

---

## Step 1: Set Up Supabase Tables

Run this SQL in your Supabase SQL Editor (Dashboard → SQL Editor → New Query):

```sql
-- Table to store Fitbit OAuth tokens (refreshed automatically)
CREATE TABLE IF NOT EXISTS api_secrets (
  service TEXT PRIMARY KEY,
  access_token TEXT,
  refresh_token TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table to store daily health metrics
CREATE TABLE IF NOT EXISTS health_timeseries (
  date DATE PRIMARY KEY,
  metrics JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table to store the latest snapshot for quick access
CREATE TABLE IF NOT EXISTS health_latest (
  id TEXT PRIMARY KEY DEFAULT 'current',
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (optional but recommended)
ALTER TABLE api_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_timeseries ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_latest ENABLE ROW LEVEL SECURITY;

-- Allow service role full access (for the Python script)
CREATE POLICY "Service role access" ON api_secrets FOR ALL USING (true);
CREATE POLICY "Service role access" ON health_timeseries FOR ALL USING (true);
CREATE POLICY "Service role access" ON health_latest FOR ALL USING (true);
```

---

## Step 2: Get Your Fitbit OAuth Tokens (One-Time)

You need to authorize your Fitbit account once to get the initial tokens.

### 2a. Create a Fitbit App

1. Go to [dev.fitbit.com/apps](https://dev.fitbit.com/apps)
2. Click "Register a new app"
3. Fill in:
   - **Application Name**: OmniGoal Tracker
   - **Description**: Personal health tracking
   - **Application Website**: http://localhost
   - **Organization**: Personal
   - **Organization Website**: http://localhost
   - **Terms of Service URL**: http://localhost
   - **Privacy Policy URL**: http://localhost
   - **OAuth 2.0 Application Type**: **Personal**
   - **Redirect URL**: `http://127.0.0.1:8080/callback`
   - **Default Access Type**: Read-Only
4. Save and note your **Client ID** and **Client Secret**

### 2b. Get Initial Tokens

Run this Python script locally ONCE to authorize:

```python
# save as: get_fitbit_tokens.py
import webbrowser
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
import requests
import base64

CLIENT_ID = "YOUR_CLIENT_ID"  # Replace with your Client ID
CLIENT_SECRET = "YOUR_CLIENT_SECRET"  # Replace with your Client Secret
REDIRECT_URI = "http://127.0.0.1:8080/callback"

# Scopes for all health data
SCOPES = "activity heartrate sleep weight nutrition profile"

auth_code = None

class CallbackHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        global auth_code
        query = parse_qs(urlparse(self.path).query)
        auth_code = query.get("code", [None])[0]
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"<h1>Success! You can close this window.</h1>")

# Step 1: Open browser for authorization
auth_url = f"https://www.fitbit.com/oauth2/authorize?response_type=code&client_id={CLIENT_ID}&redirect_uri={REDIRECT_URI}&scope={SCOPES.replace(' ', '%20')}"
print(f"Opening browser for authorization...")
webbrowser.open(auth_url)

# Step 2: Wait for callback
server = HTTPServer(("127.0.0.1", 8080), CallbackHandler)
print("Waiting for callback...")
server.handle_request()

if not auth_code:
    print("No authorization code received!")
    exit(1)

# Step 3: Exchange code for tokens
print("Exchanging code for tokens...")
basic = base64.b64encode(f"{CLIENT_ID}:{CLIENT_SECRET}".encode()).decode()
response = requests.post(
    "https://api.fitbit.com/oauth2/token",
    headers={
        "Authorization": f"Basic {basic}",
        "Content-Type": "application/x-www-form-urlencoded"
    },
    data={
        "grant_type": "authorization_code",
        "code": auth_code,
        "redirect_uri": REDIRECT_URI
    }
)

tokens = response.json()
print("\n" + "="*50)
print("SUCCESS! Copy these tokens to Supabase:")
print("="*50)
print(f"\nAccess Token:\n{tokens.get('access_token', 'ERROR')[:50]}...")
print(f"\nRefresh Token:\n{tokens.get('refresh_token', 'ERROR')}")
print("\n" + "="*50)
```

### 2c. Store Tokens in Supabase

Run this SQL in Supabase SQL Editor, replacing the tokens:

```sql
INSERT INTO api_secrets (service, access_token, refresh_token)
VALUES (
  'fitbit',
  'YOUR_ACCESS_TOKEN_HERE',
  'YOUR_REFRESH_TOKEN_HERE'
)
ON CONFLICT (service) DO UPDATE SET
  access_token = EXCLUDED.access_token,
  refresh_token = EXCLUDED.refresh_token,
  updated_at = NOW();
```

---

## Step 3: Configure GitHub Secrets

Go to your GitHub repository → Settings → Secrets and variables → Actions → New repository secret

Add these 4 secrets:

| Secret Name | Value |
|-------------|-------|
| `SUPABASE_URL` | `https://your-project.supabase.co` |
| `SUPABASE_SERVICE_KEY` | Your Supabase **service_role** key (NOT anon key!) |
| `FITBIT_CLIENT_ID` | Your Fitbit Client ID |
| `FITBIT_CLIENT_SECRET` | Your Fitbit Client Secret |

### Where to find the Service Role Key:
1. Go to Supabase Dashboard
2. Project Settings → API
3. Copy the `service_role` key (the secret one, not anon)

⚠️ **Important**: Use the `service_role` key, not the `anon` key. The service role key bypasses Row Level Security and is needed for the backend script.

---

## Step 4: Push to GitHub

```bash
git add .
git commit -m "Add automated Fitbit sync"
git push
```

---

## Step 5: Test the Workflow

1. Go to your GitHub repository
2. Click **Actions** tab
3. Select "Daily Fitbit Sync" workflow
4. Click **Run workflow** → **Run workflow**
5. Watch the logs to ensure it completes successfully

---

## How It Works

- **Schedule**: Runs daily at 6 AM UTC (adjust in `.github/workflows/fitbit-sync.yml`)
- **Incremental Sync**: Only fetches new days since last sync
- **Token Refresh**: Automatically refreshes Fitbit tokens (they expire every 8 hours)
- **Rate Limiting**: Built-in delays to avoid Fitbit API limits
- **Error Handling**: Logs errors but continues processing

---

## Troubleshooting

### "No Fitbit tokens found in DB"
→ You haven't run Step 2c yet. Insert your tokens into Supabase.

### "401 Unauthorized"
→ Your refresh token expired. Re-run the authorization script (Step 2b) and update the tokens.

### "Missing Credentials"
→ Check your GitHub Secrets are named exactly as shown in Step 3.

### Workflow not running
→ Make sure the repository has Actions enabled (Settings → Actions → General)

---

## Adjusting the Schedule

Edit `.github/workflows/fitbit-sync.yml`:

```yaml
schedule:
  - cron: '0 6 * * *'  # 6 AM UTC daily
```

Cron format: `minute hour day month weekday`

Examples:
- `'0 14 * * *'` = 2 PM UTC daily (9 AM EST)
- `'0 */6 * * *'` = Every 6 hours
- `'0 6 * * 1-5'` = 6 AM UTC on weekdays only
