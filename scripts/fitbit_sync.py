"""
Fitbit Daily Sync for GitHub Actions -> Supabase
Based on the working collect_fitbit.py logic
"""

import os
import json
import base64
import time
import datetime as dt
import requests
from pathlib import Path
from dotenv import load_dotenv
from supabase import create_client, Client

# --- Path Config ---
SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPT_DIR.parent
ENV_PATH = PROJECT_ROOT / '.env'

if ENV_PATH.exists():
    load_dotenv(dotenv_path=ENV_PATH)
    print("✅ Loaded .env file")

# --- Config & Cloud Setup ---
SUPABASE_URL = os.environ.get("SUPABASE_URL") or os.environ.get("VITE_SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_KEY") or os.environ.get("VITE_SUPABASE_KEY")

FITBIT_CLIENT_ID = os.environ.get("FITBIT_CLIENT_ID")
FITBIT_CLIENT_SECRET = os.environ.get("FITBIT_CLIENT_SECRET")

if not all([SUPABASE_URL, SUPABASE_KEY, FITBIT_CLIENT_ID, FITBIT_CLIENT_SECRET]):
    print("❌ Missing Credentials. Ensure SUPABASE_URL, SUPABASE_SERVICE_KEY, FITBIT_CLIENT_ID, FITBIT_CLIENT_SECRET are set.")
    exit(1)

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

API_1 = "https://api.fitbit.com/1"
API_1_2 = "https://api.fitbit.com/1.2"
TOKEN_URL = "https://api.fitbit.com/oauth2/token"

MAX_DAYS_PER_RUN = 7
FORCE_BACKFILL_DAYS = int(os.environ.get("FITBIT_FORCE_BACKFILL_DAYS", "7"))

# --- Database Helpers ---

def get_tokens_from_db():
    print("🔑 Fetching tokens from DB...")
    response = supabase.table("api_secrets").select("*").eq("service", "fitbit").execute()
    if not response.data:
        raise ValueError("No Fitbit tokens found in DB. Run the SQL setup script in Supabase first.")
    return response.data[0]

def update_tokens_in_db(access_token, refresh_token):
    print("💾 Updating tokens in DB...")
    supabase.table("api_secrets").upsert({
        "service": "fitbit",
        "access_token": access_token,
        "refresh_token": refresh_token,
        "updated_at": dt.datetime.utcnow().isoformat()
    }).execute()

def get_last_synced_date():
    """Find the most recent date we have in the DB"""
    try:
        response = supabase.table("health_timeseries").select("date").order("date", desc=True).limit(1).execute()
        if response.data:
            return dt.date.fromisoformat(response.data[0]['date'])
    except Exception as e:
        print(f"⚠️ Could not fetch last date: {e}")
    return None

def save_batch_to_db(rows, profile=None):
    if not rows: 
        return

    print(f"💾 Saving {len(rows)} days to 'health_timeseries'...")
    db_rows = [{
        "date": r["date"],
        "metrics": r,
        "updated_at": dt.datetime.utcnow().isoformat()
    } for r in rows]
    
    supabase.table("health_timeseries").upsert(db_rows, on_conflict="date").execute()

    latest = rows[-1]
    print(f"📸 Updating 'health_latest' snapshot for {latest['date']}...")
    
    snapshot = {
        "updated_at": dt.datetime.utcnow().isoformat(),
        "date": latest["date"],
        "profile": profile,
        "activity": {
            "steps": latest.get("steps", 0),
            "calories_out": latest.get("calories_out"),
            "distance_total": latest.get("distance_total"),
            "active_minutes": latest.get("active_minutes", 0),
            "sedentary_minutes": latest.get("sedentary_minutes", 0),
        },
        "sleep": {
            "minutes_asleep": latest.get("sleep_minutes_asleep", 0),
            "minutes_in_bed": latest.get("sleep_minutes_in_bed", 0),
            "efficiency": latest.get("sleep_efficiency", 0),
            "start_time": latest.get("sleep_start"),
            "end_time": latest.get("sleep_end")
        },
        "heart": {
            "resting_hr": latest.get("resting_hr", 0),
            "zones": {
                "fat_burn": latest.get("hr_zone_fat_burn_minutes", 0),
                "cardio": latest.get("hr_zone_cardio_minutes", 0),
                "peak": latest.get("hr_zone_peak_minutes", 0)
            }
        },
        "hrv": {
            "hrv_rmssd": latest.get("hrv_rmssd")
        }
    }
    
    supabase.table("health_latest").upsert({
        "id": "current",
        "data": snapshot,
        "updated_at": dt.datetime.utcnow().isoformat()
    }).execute()

# --- Fitbit API Logic (from working collect_fitbit.py) ---

def refresh_fitbit_token(refresh_token):
    print("🔄 Refreshing Token...")
    basic = base64.b64encode(f"{FITBIT_CLIENT_ID}:{FITBIT_CLIENT_SECRET}".encode("utf-8")).decode("utf-8")
    headers = {"Authorization": f"Basic {basic}", "Content-Type": "application/x-www-form-urlencoded"}
    data = {"grant_type": "refresh_token", "refresh_token": refresh_token}
    
    r = requests.post(TOKEN_URL, headers=headers, data=data, timeout=30)
    print(f"   Token refresh status: {r.status_code}")
    if r.status_code != 200:
        print(f"❌ TOKEN REFRESH FAILED: {r.text}")
        raise ValueError(f"Token refresh failed: {r.status_code}")
    tokens = r.json()
    print(f"✅ Token refreshed successfully. Scopes: {tokens.get('scope', 'unknown')}")
    return tokens["access_token"], tokens["refresh_token"]

def api_get(url, access_token, max_retries=5):
    """HTTP GET with retry logic for rate limits and server errors"""
    wait = 5.0
    
    for attempt in range(max_retries):
        try:
            r = requests.get(url, headers={"Authorization": f"Bearer {access_token}"}, timeout=30)
            
            if r.status_code == 429:
                retry_after = r.headers.get("Retry-After")
                sleep_s = float(retry_after) if retry_after else wait
                print(f"   ⏳ Rate limit 429. Sleeping {sleep_s:.1f}s... ({attempt+1}/{max_retries})")
                time.sleep(sleep_s)
                wait = min(wait * 2, 300)
                continue
            
            if r.status_code in (500, 502, 503, 504):
                print(f"   ⏳ Server error {r.status_code}. Sleeping {wait:.1f}s... ({attempt+1}/{max_retries})")
                time.sleep(wait)
                wait = min(wait * 2, 300)
                continue
            
            r.raise_for_status()
            return r.json()
            
        except requests.exceptions.RequestException as e:
            print(f"   ⚠️ Request error: {e}")
            if attempt < max_retries - 1:
                time.sleep(wait)
                wait = min(wait * 2, 300)
                continue
            raise
    
    raise RuntimeError(f"API failed after {max_retries} retries: {url}")

def safe_int(x):
    try:
        return int(x) if x is not None else None
    except:
        return None

def safe_float(x):
    try:
        return float(x) if x is not None else None
    except:
        return None

def fetch_profile(access_token):
    try:
        data = api_get(f"{API_1}/user/-/profile.json", access_token)
        u = data.get("user", {}) or {}
        return {
            "height_cm": safe_float(u.get("height")),
            "weight_kg": safe_float(u.get("weight")),
            "age": safe_int(u.get("age")),
            "gender": u.get("gender")
        }
    except Exception as e:
        print(f"   ⚠️ Profile fetch failed: {e}")
        return {}

def fetch_activity_summary(access_token, date_iso):
    """Fetch activity data - matches collect_fitbit.py logic"""
    try:
        data = api_get(f"{API_1_2}/user/-/activities/date/{date_iso}.json", access_token)
        print(f"   📦 Activity raw response keys: {list(data.keys()) if data else 'None'}")
        s = data.get("summary", {}) or {}
        print(f"   📦 Summary keys: {list(s.keys()) if s else 'Empty'}")
        distances = {d.get("activity"): d.get("distance") for d in (s.get("distances") or [])}
        
        result = {
            "steps": safe_int(s.get("steps")),
            "calories_out": safe_int(s.get("caloriesOut")),
            "distance_total": safe_float(distances.get("total")),
            "floors": safe_int(s.get("floors")),
            "active_minutes": safe_int(s.get("activeMinutes")),
            "sedentary_minutes": safe_int(s.get("sedentaryMinutes")),
            "very_active_minutes": safe_int(s.get("veryActiveMinutes")),
            "fairly_active_minutes": safe_int(s.get("fairlyActiveMinutes")),
            "lightly_active_minutes": safe_int(s.get("lightlyActiveMinutes")),
        }
        print(f"   👟 Steps: {result['steps']}, Calories: {result['calories_out']}")
        return result
    except Exception as e:
        print(f"   ⚠️ Activity fetch failed: {e}")
        import traceback
        traceback.print_exc()
        return {}

def fetch_sleep(access_token, date_iso):
    """Fetch sleep data - matches collect_fitbit.py logic"""
    try:
        data = api_get(f"{API_1_2}/user/-/sleep/date/{date_iso}.json", access_token)
        sleeps = data.get("sleep", []) or []
        
        if not sleeps:
            print(f"   💤 No sleep sessions for {date_iso}")
            return None
        
        # Find main sleep: prioritize isMainSleep, otherwise longest
        main_candidates = [s for s in sleeps if s.get("isMainSleep")]
        if main_candidates:
            main = max(main_candidates, key=lambda x: x.get("minutesAsleep") or 0)
        else:
            main = max(sleeps, key=lambda x: x.get("minutesAsleep") or 0)
        
        result = {
            "minutes_asleep": safe_int(main.get("minutesAsleep")),
            "minutes_in_bed": safe_int(main.get("timeInBed")),
            "efficiency": safe_int(main.get("efficiency")),
            "start": main.get("startTime"),
            "end": main.get("endTime"),
        }
        print(f"   💤 Sleep: {result['minutes_asleep']} mins asleep")
        return result
    except Exception as e:
        print(f"   ⚠️ Sleep fetch failed: {e}")
        return None

def fetch_heart_daily(access_token, date_iso):
    """Fetch heart rate data - matches collect_fitbit.py logic"""
    try:
        data = api_get(f"{API_1}/user/-/activities/heart/date/{date_iso}/1d.json", access_token)
        arr = data.get("activities-heart", []) or []
        
        if not arr:
            print(f"   ❤️ No heart data for {date_iso}")
            return {}
        
        value = arr[0].get("value", {}) or {}
        zones = value.get("heartRateZones", []) or []
        zones_map = {z.get("name"): z for z in zones}
        
        def zmin(name):
            z = zones_map.get(name)
            return safe_int(z.get("minutes")) if z else None
        
        result = {
            "resting_hr": safe_int(value.get("restingHeartRate")),
            "hr_zone_fat_burn_minutes": zmin("Fat Burn"),
            "hr_zone_cardio_minutes": zmin("Cardio"),
            "hr_zone_peak_minutes": zmin("Peak"),
        }
        print(f"   ❤️ Resting HR: {result['resting_hr']}")
        return result
    except Exception as e:
        print(f"   ⚠️ Heart fetch failed: {e}")
        return {}

def fetch_hrv(access_token, date_iso):
    """Fetch HRV data - matches collect_fitbit.py logic"""
    try:
        data = api_get(f"{API_1}/user/-/hrv/date/{date_iso}.json", access_token)
        arr = data.get("hrv", []) or []
        
        if not arr:
            print(f"   📊 No HRV data for {date_iso}")
            return {}
        
        v = arr[0].get("value") or {}
        result = {
            "hrv_rmssd": safe_float(v.get("dailyRmssd")),
            "hrv_sdnn": safe_float(v.get("dailySdnn")),
        }
        print(f"   📊 HRV rMSSD: {result['hrv_rmssd']}")
        return result
    except Exception as e:
        print(f"   ⚠️ HRV fetch failed: {e}")
        return {}

def fetch_cardio_fitness(access_token, date_iso):
    """Fetch VO2 Max - matches collect_fitbit.py logic"""
    try:
        # Use single attempt since this endpoint often returns 403
        r = requests.get(
            f"{API_1}/user/-/cardioscore/date/{date_iso}.json",
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=30
        )
        if r.status_code != 200:
            return {}  # Fail silently - this endpoint often has permission issues
        
        data = r.json()
        arr = data.get("cardioscore", []) or []
        
        if not arr:
            return {}
        
        value = arr[0].get("value")
        vo2 = None
        level = None
        
        if isinstance(value, dict):
            vo2 = value.get("vo2Max")
            level = value.get("cardioFitnessLevel")
        else:
            vo2 = value
        
        return {"vo2max": vo2, "cardio_fitness_level": level}
    except Exception as e:
        # This endpoint often returns 403, fail silently
        return {}

def fetch_weight(access_token, date_iso):
    """Fetch weight data"""
    try:
        data = api_get(f"{API_1}/user/-/body/log/weight/date/{date_iso}.json", access_token)
        weights = data.get("weight", []) or []
        
        if not weights:
            return {}
        
        w = weights[0]
        return {
            "weight": safe_float(w.get("weight")),
            "bmi": safe_float(w.get("bmi")),
            "fat": safe_float(w.get("fat")),
        }
    except Exception as e:
        return {}

def build_row_for_date(access_token, date_iso):
    """Build a complete row for a single date - matches collect_fitbit.py"""
    print(f"📥 Fetching {date_iso}...")
    
    activity = fetch_activity_summary(access_token, date_iso)
    sleep = fetch_sleep(access_token, date_iso)
    heart = fetch_heart_daily(access_token, date_iso)
    hrv = fetch_hrv(access_token, date_iso)
    cardio = fetch_cardio_fitness(access_token, date_iso)
    weight = fetch_weight(access_token, date_iso)
    
    return {
        "date": date_iso,
        
        # Activity
        "steps": activity.get("steps"),
        "calories_out": activity.get("calories_out"),
        "distance_total": activity.get("distance_total"),
        "floors": activity.get("floors"),
        "active_minutes": activity.get("active_minutes"),
        "sedentary_minutes": activity.get("sedentary_minutes"),
        "very_active_minutes": activity.get("very_active_minutes"),
        "fairly_active_minutes": activity.get("fairly_active_minutes"),
        "lightly_active_minutes": activity.get("lightly_active_minutes"),
        
        # Sleep
        "sleep_minutes_asleep": (sleep or {}).get("minutes_asleep"),
        "sleep_minutes_in_bed": (sleep or {}).get("minutes_in_bed"),
        "sleep_efficiency": (sleep or {}).get("efficiency"),
        "sleep_start": (sleep or {}).get("start"),
        "sleep_end": (sleep or {}).get("end"),
        
        # Heart
        "resting_hr": heart.get("resting_hr"),
        "hr_zone_fat_burn_minutes": heart.get("hr_zone_fat_burn_minutes"),
        "hr_zone_cardio_minutes": heart.get("hr_zone_cardio_minutes"),
        "hr_zone_peak_minutes": heart.get("hr_zone_peak_minutes"),
        
        # HRV
        "hrv_rmssd": hrv.get("hrv_rmssd"),
        
        # Cardio Fitness
        "vo2max": cardio.get("vo2max"),
        
        # Weight
        "weight": weight.get("weight"),
    }

# --- Main Execution ---

def get_dates_with_missing_data():
    """Find dates that have null/zero data and need re-sync"""
    try:
        response = supabase.table("health_timeseries").select("date, metrics").order("date", desc=True).limit(60).execute()
        missing = []
        for row in response.data or []:
            m = row.get("metrics", {})
            steps = m.get("steps")
            sleep = m.get("sleep_minutes_asleep")
            rhr = m.get("resting_hr")
            calories_out = m.get("calories_out")
            # If activity, sleep, and HR are all missing, it's likely bad data
            if not steps and not sleep and not rhr and not calories_out:
                missing.append(row["date"])
        return missing
    except Exception as e:
        print(f"⚠️ Could not check for missing data: {e}")
        return []

def main():
    try:
        # 1. Auth
        secrets = get_tokens_from_db()
        access_token, new_refresh_token = refresh_fitbit_token(secrets["refresh_token"])
        update_tokens_in_db(access_token, new_refresh_token)

        # 2. Fetch Profile
        profile = fetch_profile(access_token)

        # 3. Check for dates with missing/bad data that need re-sync
        bad_dates = get_dates_with_missing_data()
        if bad_dates:
            print(f"🔄 Found {len(bad_dates)} dates with missing data: {bad_dates}")

        # 4. Determine Date Range
        today = dt.date.today()
        last_synced = get_last_synced_date()
        
        if not last_synced:
            print("🆕 No existing data. Starting backfill from Jan 1...")
            start_date = dt.date(today.year, 1, 1)
        else:
            start_date = last_synced + dt.timedelta(days=1)
            if start_date > today:
                start_date = today

        # Generate list of dates
        delta = (today - start_date).days
        if delta < 0:
            delta = 0
        
        days_count = min(delta + 1, MAX_DAYS_PER_RUN)
        
        days_to_fetch = []
        for i in range(days_count):
            days_to_fetch.append(start_date + dt.timedelta(days=i))

        # Force backfill recent window to overwrite bad rows
        if FORCE_BACKFILL_DAYS > 0:
            backfill_start = today - dt.timedelta(days=FORCE_BACKFILL_DAYS - 1)
            for i in range(FORCE_BACKFILL_DAYS):
                d = backfill_start + dt.timedelta(days=i)
                if d not in days_to_fetch and len(days_to_fetch) < MAX_DAYS_PER_RUN:
                    days_to_fetch.append(d)

        # Add bad dates that need re-sync (up to limit)
        for bad_date in bad_dates:
            d = dt.date.fromisoformat(bad_date)
            if d not in days_to_fetch and len(days_to_fetch) < MAX_DAYS_PER_RUN:
                days_to_fetch.append(d)

        # Always include today
        if today not in days_to_fetch:
            days_to_fetch.append(today)
        
        # Sort dates
        days_to_fetch.sort()

        print(f"📅 Syncing {len(days_to_fetch)} days: {days_to_fetch[0]} to {days_to_fetch[-1]}")

        # 4. Fetch Loop
        rows = []
        for d in days_to_fetch:
            row = build_row_for_date(access_token, d.isoformat())
            rows.append(row)
            time.sleep(0.5)  # Rate limiting

        # 5. Save
        save_batch_to_db(rows, profile)
        print("✅ Sync Success")

    except Exception as e:
        print(f"🔥 Fatal Error: {e}")
        import traceback
        traceback.print_exc()
        exit(1)

if __name__ == "__main__":
    main()
