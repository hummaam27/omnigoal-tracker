"""
One-time script to get initial Fitbit OAuth tokens.
Run this locally, then store the tokens in Supabase.

Usage:
1. Update CLIENT_ID and CLIENT_SECRET below
2. Run: python scripts/get_fitbit_tokens.py
3. Authorize in the browser that opens
4. Copy the tokens to Supabase (see SETUP_GUIDE.md)
"""

import webbrowser
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
import requests
import base64
import os
from pathlib import Path

# Try to load from .env if it exists
try:
    from dotenv import load_dotenv
    env_path = Path(__file__).resolve().parent.parent / '.env'
    if env_path.exists():
        load_dotenv(dotenv_path=env_path)
        print("✅ Loaded .env file")
except ImportError:
    pass

# Get credentials from environment or prompt
CLIENT_ID = os.environ.get("FITBIT_CLIENT_ID")
CLIENT_SECRET = os.environ.get("FITBIT_CLIENT_SECRET")

if not CLIENT_ID:
    CLIENT_ID = input("Enter your Fitbit Client ID: ").strip()
if not CLIENT_SECRET:
    CLIENT_SECRET = input("Enter your Fitbit Client Secret: ").strip()

REDIRECT_URI = "http://127.0.0.1:8080/callback"

# Scopes for all health data we need
SCOPES = "activity heartrate sleep weight nutrition profile"

auth_code = None

class CallbackHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        global auth_code
        query = parse_qs(urlparse(self.path).query)
        auth_code = query.get("code", [None])[0]
        
        self.send_response(200)
        self.send_header("Content-type", "text/html")
        self.end_headers()
        self.wfile.write(b"""
            <html>
            <body style="font-family: system-ui; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; background: #f0fdf4;">
                <div style="text-align: center; padding: 40px; background: white; border-radius: 20px; box-shadow: 0 4px 20px rgba(0,0,0,0.1);">
                    <h1 style="color: #10b981;">Success!</h1>
                    <p style="color: #64748b;">Authorization complete. You can close this window.</p>
                    <p style="color: #64748b;">Check your terminal for the tokens.</p>
                </div>
            </body>
            </html>
        """)
    
    def log_message(self, format, *args):
        pass  # Suppress HTTP logs

def main():
    global auth_code
    
    print("\n" + "="*60)
    print("  FITBIT AUTHORIZATION")
    print("="*60)
    
    # Build authorization URL
    auth_url = (
        f"https://www.fitbit.com/oauth2/authorize"
        f"?response_type=code"
        f"&client_id={CLIENT_ID}"
        f"&redirect_uri={REDIRECT_URI}"
        f"&scope={SCOPES.replace(' ', '%20')}"
        f"&expires_in=604800"  # 7 days
    )
    
    print("\n📱 Opening browser for Fitbit authorization...")
    print("   (If browser doesn't open, copy this URL manually)")
    print(f"\n   {auth_url}\n")
    
    webbrowser.open(auth_url)
    
    # Start local server to catch the callback
    print("⏳ Waiting for authorization callback...")
    server = HTTPServer(("127.0.0.1", 8080), CallbackHandler)
    server.handle_request()
    
    if not auth_code:
        print("\n❌ No authorization code received!")
        print("   Make sure you completed the authorization in the browser.")
        return
    
    print("\n✅ Authorization code received!")
    print("🔄 Exchanging code for tokens...")
    
    # Exchange authorization code for tokens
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
    
    if response.status_code != 200:
        print(f"\n❌ Token exchange failed: {response.status_code}")
        print(response.text)
        return
    
    tokens = response.json()
    access_token = tokens.get("access_token", "")
    refresh_token = tokens.get("refresh_token", "")
    
    print("\n" + "="*60)
    print("  ✅ SUCCESS! TOKENS RECEIVED")
    print("="*60)
    
    print("\n📋 Copy this SQL and run it in Supabase SQL Editor:\n")
    print("-"*60)
    print(f"""
INSERT INTO api_secrets (service, access_token, refresh_token)
VALUES (
  'fitbit',
  '{access_token}',
  '{refresh_token}'
)
ON CONFLICT (service) DO UPDATE SET
  access_token = EXCLUDED.access_token,
  refresh_token = EXCLUDED.refresh_token,
  updated_at = NOW();
""")
    print("-"*60)
    
    print("\n💡 After running the SQL above, your GitHub Action will")
    print("   automatically refresh tokens on each run.")
    print("\n" + "="*60)

if __name__ == "__main__":
    main()
