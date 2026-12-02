import json, os, sys, time, urllib.request, urllib.parse
CID = "14d82eec-204b-4c2f-b7e8-296a70dab67e"
AUTH = "https://login.microsoftonline.com/consumers/oauth2/v2.0"
SCOPE = os.environ.get("PROBE_SCOPE", "Calendars.ReadWrite User.Read offline_access")
def post(url, data):
    req = urllib.request.Request(url, urllib.parse.urlencode(data).encode())
    try:
        return json.load(urllib.request.urlopen(req))
    except urllib.error.HTTPError as e:
        return json.load(e)
dc = post(AUTH + "/devicecode", {"client_id": CID, "scope": SCOPE})
print(dc["message"], flush=True)
while True:
    time.sleep(dc.get("interval", 5))
    t = post(AUTH + "/token", {"client_id": CID, "grant_type": "urn:ietf:params:oauth:grant-type:device_code", "device_code": dc["device_code"]})
    if "access_token" in t:
        t["obtained"] = time.time()
        json.dump(t, open("tokens.json", "w"))
        print("SIGNED-IN", flush=True); break
    if t.get("error") != "authorization_pending":
        print("FAILED", t.get("error"), t.get("error_description", "")[:200], flush=True); sys.exit(1)
