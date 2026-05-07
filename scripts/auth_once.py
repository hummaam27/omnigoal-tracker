import base64
import json
import os
import threading
import urllib.parse
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer

import requests
from dotenv import load_dotenv

load_dotenv()

CLIENT_ID = os.environ["FITBIT_CLIENT_ID"].strip()
CLIENT_SECRET = os.environ["FITBIT_CLIENT_SECRET"].strip()
REDIRECT_URI = os.environ["FITBIT_REDIRECT_URI"].strip()

# Choose scopes you want. Start simple:
SCOPES = [
  "activity",
  "heartrate",
  "sleep",
  "nutrition",
  "weight",
  "profile",
  "settings",
  "social",
  "location",
]



AUTH_URL = "https://www.fitbit.com/oauth2/authorize"
TOKEN_URL = "https://api.fitbit.com/oauth2/token"


class CallbackHandler(BaseHTTPRequestHandler):
    auth_code = None
    error = None

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/callback":
            self.send_response(404)
            self.end_headers()
            self.wfile.write(b"Not found")
            return

        qs = urllib.parse.parse_qs(parsed.query)
        if "error" in qs:
            CallbackHandler.error = qs["error"][0]
        if "code" in qs:
            CallbackHandler.auth_code = qs["code"][0]

        self.send_response(200)
        self.end_headers()
        self.wfile.write(
            b"Authorization received. You can close this tab and return to the terminal."
        )

    def log_message(self, format, *args):
        # silence request logs
        return


def start_server():
    server = HTTPServer(("127.0.0.1", 8080), CallbackHandler)
    server.handle_request()  # handle a single callback request
    server.server_close()


def save_refresh_token(token: str):
    env_path = os.path.join(os.path.dirname(__file__), ".env")
    lines = []
    with open(env_path, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()

    out = []
    replaced = False
    for line in lines:
        if line.startswith("FITBIT_REFRESH_TOKEN="):
            out.append(f"FITBIT_REFRESH_TOKEN={token}")
            replaced = True
        else:
            out.append(line)
    if not replaced:
        out.append(f"FITBIT_REFRESH_TOKEN={token}")

    with open(env_path, "w", encoding="utf-8") as f:
        f.write("\n".join(out) + "\n")


def main():
    # Start local callback server
    t = threading.Thread(target=start_server, daemon=True)
    t.start()

    params = {
        "client_id": CLIENT_ID,
        "response_type": "code",
        "scope": " ".join(SCOPES),
        "redirect_uri": REDIRECT_URI,
    }
    url = AUTH_URL + "?" + urllib.parse.urlencode(params)

    print("\nOpen this URL in your browser to authorize:\n")
    print(url, "\n")
    try:
        webbrowser.open(url)
    except Exception:
        pass

    # Wait for callback
    t.join(timeout=300)
    if CallbackHandler.error:
        raise SystemExit(f"OAuth error: {CallbackHandler.error}")
    if not CallbackHandler.auth_code:
        raise SystemExit("No auth code received. Did you complete the browser consent?")

    code = CallbackHandler.auth_code

    basic = base64.b64encode(f"{CLIENT_ID}:{CLIENT_SECRET}".encode("utf-8")).decode("utf-8")
    headers = {
        "Authorization": f"Basic {basic}",
        "Content-Type": "application/x-www-form-urlencoded",
    }
    data = {
        "client_id": CLIENT_ID,
        "grant_type": "authorization_code",
        "redirect_uri": REDIRECT_URI,
        "code": code,
    }

    r = requests.post(TOKEN_URL, headers=headers, data=data, timeout=30)
    if r.status_code != 200:
        raise SystemExit(f"Token exchange failed ({r.status_code}): {r.text}")

    payload = r.json()
    refresh_token = payload.get("refresh_token")
    if not refresh_token:
        raise SystemExit("No refresh_token returned. Check your app type/scopes.")

    save_refresh_token(refresh_token)
    print("\n✅ Saved FITBIT_REFRESH_TOKEN into collectors/fitbit/.env")
    print("Next: run collect_fitbit.py to pull steps + sleep.\n")


if __name__ == "__main__":
    main()
