# Minimal Graph client: token refresh plus a raw request that returns status, headers, body.
import json, os, time, urllib.request, urllib.parse
CID = "14d82eec-204b-4c2f-b7e8-296a70dab67e"
TOK = "tokens.json"
def token():
    t = json.load(open(TOK))
    if time.time() > t["obtained"] + t["expires_in"] - 120:
        d = urllib.parse.urlencode({"client_id": CID, "grant_type": "refresh_token", "refresh_token": t["refresh_token"], "scope": os.environ.get("PROBE_SCOPE", "Calendars.ReadWrite User.Read offline_access")}).encode()
        n = json.load(urllib.request.urlopen("https://login.microsoftonline.com/consumers/oauth2/v2.0/token", d))
        n["obtained"] = time.time(); json.dump(n, open(TOK, "w")); t = n
    return t["access_token"]
def call(method, url, body=None, headers=None):
    if not url.startswith("http"): url = "https://graph.microsoft.com/v1.0" + url
    h = {"Authorization": "Bearer " + token(), "Content-Type": "application/json"}
    h.update(headers or {})
    req = urllib.request.Request(url, json.dumps(body).encode() if body is not None else None, h, method=method)
    try:
        r = urllib.request.urlopen(req); code = r.status
    except urllib.error.HTTPError as e:
        r = e; code = e.code
    raw = r.read().decode()
    try: data = json.loads(raw) if raw else None
    except ValueError: data = raw
    return code, dict(r.headers), data
