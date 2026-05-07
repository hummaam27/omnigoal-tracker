"""
One-time script to update Fitbit tokens in Supabase from local .env
Run this once to sync your working local tokens to the cloud.

Required environment variables (load via .env or shell):
  VITE_SUPABASE_URL, VITE_SUPABASE_KEY,
  FITBIT_ACCESS_TOKEN, FITBIT_REFRESH_TOKEN
"""
import os
import datetime as dt
import requests
from dotenv import load_dotenv

# Load credentials from a local .env file in the project root
load_dotenv()

SUPABASE_URL = os.environ.get("VITE_SUPABASE_URL")
SUPABASE_KEY = os.environ.get("VITE_SUPABASE_KEY")
ACCESS_TOKEN = os.environ.get("FITBIT_ACCESS_TOKEN")
REFRESH_TOKEN = os.environ.get("FITBIT_REFRESH_TOKEN")

if not all([SUPABASE_URL, SUPABASE_KEY, ACCESS_TOKEN, REFRESH_TOKEN]):
    print("❌ Missing credentials")
    print(f"   SUPABASE_URL: {'✅' if SUPABASE_URL else '❌'}")
    print(f"   SUPABASE_KEY: {'✅' if SUPABASE_KEY else '❌'}")
    print(f"   FITBIT_ACCESS_TOKEN: {'✅' if ACCESS_TOKEN else '❌'}")
    print(f"   FITBIT_REFRESH_TOKEN: {'✅' if REFRESH_TOKEN else '❌'}")
    exit(1)

print(f"🔑 Refresh token (first 20 chars): {REFRESH_TOKEN[:20]}...")

# Use REST API directly to avoid supabase package issues
headers = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json",
    "Prefer": "resolution=merge-duplicates"
}

payload = {
    "service": "fitbit",
    "access_token": ACCESS_TOKEN,
    "refresh_token": REFRESH_TOKEN,
    "updated_at": dt.datetime.utcnow().isoformat()
}

print("💾 Updating Fitbit tokens in Supabase...")
url = f"{SUPABASE_URL}/rest/v1/api_secrets"
r = requests.post(url, headers=headers, json=payload)

if r.status_code in (200, 201):
    print("✅ Tokens updated in Supabase!")
    print("   Now trigger GitHub Actions to test.")
else:
    print(f"❌ Failed: {r.status_code} - {r.text}")
