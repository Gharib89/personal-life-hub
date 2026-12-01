# Q2: do event change notifications fire for a personal account?
import json, time, datetime
from g import call
U = open("url.txt").read().strip()
exp = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=2)).strftime("%Y-%m-%dT%H:%M:%SZ")
c, h, s = call("POST", "/subscriptions", {"changeType": "created,updated,deleted", "notificationUrl": U + "/",
    "resource": "me/events", "expirationDateTime": exp, "clientState": "probe-q2"})
print("subscribe", c, json.dumps({k: s.get(k) for k in ("id", "resource", "expirationDateTime", "error")}), flush=True)
if c != 201: raise SystemExit
t0 = time.time()
c, h, e = call("POST", "/me/events", {"subject": "probe-webhook", "start": {"dateTime": "2026-12-21T10:00:00", "timeZone": "UTC"}, "end": {"dateTime": "2026-12-21T10:30:00", "timeZone": "UTC"}})
print("create", c, flush=True); time.sleep(20)
c, h, _ = call("PATCH", f"/me/events/{e['id']}", {"subject": "probe-webhook v2"}); print("patch", c, flush=True); time.sleep(20)
c, h, _ = call("DELETE", f"/me/events/{e['id']}"); print("delete", c, flush=True); time.sleep(60)
for l in open("notifications.log"):
    r = json.loads(l); b = json.loads(r["body"]) if r["kind"] == "notification" else {}
    print(round(r["t"] - t0, 1), r["kind"], [(v.get("changeType"), v.get("clientState")) for v in b.get("value", [])])
print(json.dumps({"subscription_id": s["id"]}))
