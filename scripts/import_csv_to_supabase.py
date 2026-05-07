"""
Import historical Fitbit CSV data to Supabase.

This script reads your local CSV file with historical health data
and uploads it to Supabase. Run this ONCE to backfill your database.

Usage:
    python scripts/import_csv_to_supabase.py path/to/your/data.csv

The CSV should have columns like:
    date, steps, calories_out, sleep_minutes_asleep, resting_hr, etc.

The script will map common column names automatically.
"""

import os
import sys
import csv
import json
import datetime as dt
from pathlib import Path

# Try to load environment variables
try:
    from dotenv import load_dotenv
    env_path = Path(__file__).resolve().parent.parent / '.env'
    if env_path.exists():
        load_dotenv(dotenv_path=env_path)
        print("✅ Loaded .env file")
except ImportError:
    print("⚠️ python-dotenv not installed, using environment variables only")

try:
    import requests
except ImportError:
    print("❌ Please install requests: pip install requests")
    sys.exit(1)

# --- Config ---
SUPABASE_URL = os.environ.get("SUPABASE_URL") or os.environ.get("VITE_SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_KEY") or os.environ.get("VITE_SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    print("❌ Missing SUPABASE_URL or SUPABASE_SERVICE_KEY")
    print("   Set them in .env or as environment variables")
    sys.exit(1)

# Simple Supabase REST client
class SupabaseREST:
    def __init__(self, url, key):
        self.url = url.rstrip('/')
        self.headers = {
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates"
        }
    
    def upsert(self, table, data):
        endpoint = f"{self.url}/rest/v1/{table}"
        response = requests.post(endpoint, headers=self.headers, json=data)
        if response.status_code not in [200, 201, 204]:
            raise Exception(f"Supabase error: {response.status_code} - {response.text}")
        return response

supabase = SupabaseREST(SUPABASE_URL, SUPABASE_KEY)

# --- Column Mapping ---
# Maps common CSV column names to our database schema
COLUMN_MAP = {
    # Date
    'date': 'date',
    'Date': 'date',
    'DATE': 'date',
    
    # Steps
    'steps': 'steps',
    'Steps': 'steps',
    'step_count': 'steps',
    'daily_steps': 'steps',
    
    # Calories
    'calories_out': 'calories_out',
    'caloriesOut': 'calories_out',
    'calories_burned': 'calories_out',
    'total_calories': 'calories_out',
    'calories_in': 'calories_in',
    'caloriesIn': 'calories_in',
    
    # Distance
    'distance': 'distance_total',
    'distance_total': 'distance_total',
    'total_distance': 'distance_total',
    
    # Active minutes
    'active_minutes': 'active_minutes',
    'activeMinutes': 'active_minutes',
    'very_active_minutes': 'very_active_minutes',
    'veryActiveMinutes': 'very_active_minutes',
    'fairly_active_minutes': 'fairly_active_minutes',
    'fairlyActiveMinutes': 'fairly_active_minutes',
    'lightly_active_minutes': 'lightly_active_minutes',
    'lightlyActiveMinutes': 'lightly_active_minutes',
    'sedentary_minutes': 'sedentary_minutes',
    'sedentaryMinutes': 'sedentary_minutes',
    
    # Sleep
    'sleep_minutes_asleep': 'sleep_minutes_asleep',
    'minutesAsleep': 'sleep_minutes_asleep',
    'minutes_asleep': 'sleep_minutes_asleep',
    'sleep_duration': 'sleep_minutes_asleep',
    'sleep_minutes_in_bed': 'sleep_minutes_in_bed',
    'minutesInBed': 'sleep_minutes_in_bed',
    'time_in_bed': 'sleep_minutes_in_bed',
    'sleep_efficiency': 'sleep_efficiency',
    'sleepEfficiency': 'sleep_efficiency',
    'efficiency': 'sleep_efficiency',
    'sleep_start': 'sleep_start',
    'sleepStart': 'sleep_start',
    'sleep_end': 'sleep_end',
    'sleepEnd': 'sleep_end',
    
    # Heart rate
    'resting_hr': 'resting_hr',
    'restingHeartRate': 'resting_hr',
    'resting_heart_rate': 'resting_hr',
    'hr_zone_fat_burn_minutes': 'hr_zone_fat_burn_minutes',
    'fatBurnMinutes': 'hr_zone_fat_burn_minutes',
    'fat_burn_minutes': 'hr_zone_fat_burn_minutes',
    'hr_zone_cardio_minutes': 'hr_zone_cardio_minutes',
    'cardioMinutes': 'hr_zone_cardio_minutes',
    'cardio_minutes': 'hr_zone_cardio_minutes',
    'hr_zone_peak_minutes': 'hr_zone_peak_minutes',
    'peakMinutes': 'hr_zone_peak_minutes',
    'peak_minutes': 'hr_zone_peak_minutes',
    
    # HRV
    'hrv_rmssd': 'hrv_rmssd',
    'hrv': 'hrv_rmssd',
    'HRV': 'hrv_rmssd',
    'dailyRmssd': 'hrv_rmssd',
    
    # Weight
    'weight': 'weight',
    'Weight': 'weight',
    'weight_kg': 'weight',
    
    # VO2 Max
    'vo2max': 'vo2max',
    'vo2Max': 'vo2max',
    'cardio_score': 'vo2max',
    
    # Floors
    'floors': 'floors',
    'Floors': 'floors',
}

def safe_int(val):
    if val is None or val == '' or val == 'null' or val == 'None':
        return None
    try:
        return int(float(val))
    except (ValueError, TypeError):
        return None

def safe_float(val):
    if val is None or val == '' or val == 'null' or val == 'None':
        return None
    try:
        return float(val)
    except (ValueError, TypeError):
        return None

def parse_date(val):
    """Try multiple date formats"""
    if not val:
        return None
    
    formats = [
        '%Y-%m-%d',
        '%m/%d/%Y',
        '%d/%m/%Y',
        '%Y/%m/%d',
        '%m-%d-%Y',
        '%d-%m-%Y',
    ]
    
    for fmt in formats:
        try:
            return dt.datetime.strptime(val.strip(), fmt).date().isoformat()
        except ValueError:
            continue
    
    print(f"⚠️ Could not parse date: {val}")
    return None

def map_row(row, header_map):
    """Convert a CSV row to our database schema"""
    mapped = {}
    
    for csv_col, db_col in header_map.items():
        val = row.get(csv_col)
        if val is None or val == '':
            continue
            
        if db_col == 'date':
            mapped[db_col] = parse_date(val)
        elif db_col in ['weight', 'distance_total', 'hrv_rmssd']:
            mapped[db_col] = safe_float(val)
        elif db_col in ['sleep_start', 'sleep_end', 'vo2max']:
            mapped[db_col] = val  # Keep as string
        else:
            mapped[db_col] = safe_int(val)
    
    return mapped

def import_csv(csv_path):
    print(f"\n📂 Reading CSV: {csv_path}")
    
    if not os.path.exists(csv_path):
        print(f"❌ File not found: {csv_path}")
        return
    
    rows = []
    
    with open(csv_path, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        
        # Build header mapping
        header_map = {}
        for col in reader.fieldnames:
            if col in COLUMN_MAP:
                header_map[col] = COLUMN_MAP[col]
            else:
                # Try lowercase
                if col.lower() in COLUMN_MAP:
                    header_map[col] = COLUMN_MAP[col.lower()]
        
        print(f"📋 Found columns: {list(reader.fieldnames)}")
        print(f"📋 Mapped columns: {header_map}")
        
        if 'date' not in header_map.values():
            print("❌ No 'date' column found! Cannot import without dates.")
            return
        
        for row in reader:
            mapped = map_row(row, header_map)
            if mapped.get('date'):
                rows.append(mapped)
    
    print(f"\n📊 Parsed {len(rows)} rows")
    
    if not rows:
        print("❌ No valid rows to import")
        return
    
    # Deduplicate by date (keep the row with more non-null values)
    date_map = {}
    for row in rows:
        date = row.get('date')
        if date not in date_map:
            date_map[date] = row
        else:
            # Keep the row with more data
            existing_count = sum(1 for v in date_map[date].values() if v is not None)
            new_count = sum(1 for v in row.values() if v is not None)
            if new_count > existing_count:
                date_map[date] = row
    
    rows = list(date_map.values())
    print(f"📊 After deduplication: {len(rows)} unique dates")
    
    # Sort by date
    rows.sort(key=lambda x: x['date'])
    
    print(f"📅 Date range: {rows[0]['date']} to {rows[-1]['date']}")
    
    # Confirm before uploading
    confirm = input(f"\n⚠️ Upload {len(rows)} rows to Supabase? (y/n): ").strip().lower()
    if confirm != 'y':
        print("Cancelled.")
        return
    
    # Upload in batches
    BATCH_SIZE = 100
    total_uploaded = 0
    
    for i in range(0, len(rows), BATCH_SIZE):
        batch = rows[i:i+BATCH_SIZE]
        
        db_rows = [{
            "date": r["date"],
            "metrics": r,
            "updated_at": dt.datetime.utcnow().isoformat()
        } for r in batch]
        
        try:
            supabase.upsert("health_timeseries", db_rows)
            total_uploaded += len(batch)
            print(f"✅ Uploaded {total_uploaded}/{len(rows)} rows...")
        except Exception as e:
            print(f"❌ Error uploading batch: {e}")
            continue
    
    # Update the latest snapshot with the most recent day
    latest = rows[-1]
    print(f"\n📸 Updating 'health_latest' snapshot for {latest['date']}...")
    
    snapshot = {
        "updated_at": dt.datetime.utcnow().isoformat(),
        "date": latest["date"],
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
    
    supabase.upsert("health_latest", [{
        "id": "current",
        "data": snapshot,
        "updated_at": dt.datetime.utcnow().isoformat()
    }])
    
    print(f"\n✅ Import complete! {total_uploaded} rows uploaded to Supabase.")
    print("   Your historical data is now in the cloud.")
    print("   The daily sync will continue from the latest date.")

def main():
    if len(sys.argv) < 2:
        print("Usage: python import_csv_to_supabase.py <path_to_csv>")
        print("\nExample:")
        print("  python scripts/import_csv_to_supabase.py C:/Users/You/fitbit_data.csv")
        return
    
    csv_path = sys.argv[1]
    import_csv(csv_path)

if __name__ == "__main__":
    main()
