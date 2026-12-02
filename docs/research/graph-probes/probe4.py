# Q4: Microsoft To Do. Does dueDateTime keep its time part? Does If-Match on todoTask PATCH/DELETE refuse a stale etag?
# Runs in a throwaway list that it deletes at the end. Sign in with PROBE_SCOPE="Tasks.ReadWrite User.Read offline_access".
import json
from g import call
def show(label, r, keys=("@odata.etag", "title", "dueDateTime", "reminderDateTime", "isReminderOn", "startDateTime", "lastModifiedDateTime")):
    code, h, d = r
    out = {"step": label, "status": code, "ETag-header": h.get("ETag")}
    if isinstance(d, dict):
        out.update({k: d.get(k) for k in keys if k in d})
        if "error" in d: out["error"] = d["error"]
    print(json.dumps(out), flush=True); return d
lst = show("create list", call("POST", "/me/todo/lists", {"displayName": "probe-todo"}), ("id", "displayName", "@odata.etag"))
L = f"/me/todo/lists/{lst['id']}/tasks"

# --- A. due time round trip ---
due_cases = [
    ("UTC 15:30", {"dateTime": "2026-12-20T15:30:00", "timeZone": "UTC"}),
    ("Windows tz 'Egypt Standard Time' 15:30", {"dateTime": "2026-12-20T15:30:00", "timeZone": "Egypt Standard Time"}),
    ("IANA 'Africa/Cairo' 15:30", {"dateTime": "2026-12-20T15:30:00", "timeZone": "Africa/Cairo"}),
    ("UTC 23:30 (near day edge)", {"dateTime": "2026-12-20T23:30:00", "timeZone": "UTC"}),
]
ids = []
for label, due in due_cases:
    t = show(f"create due={label}", call("POST", L, {"title": f"probe-due {label}", "dueDateTime": due}))
    if isinstance(t, dict) and "id" in t:
        ids.append(t["id"])
        show(f"get due={label}", call("GET", f"{L}/{t['id']}"))
        show(f"get due={label} Prefer tz Egypt", call("GET", f"{L}/{t['id']}", None, {"Prefer": 'outlook.timezone="Egypt Standard Time"'}))
if ids:
    show("patch due to 08:15 UTC", call("PATCH", f"{L}/{ids[0]}", {"dueDateTime": {"dateTime": "2026-12-21T08:15:00", "timeZone": "UTC"}}))
    show("get after due patch", call("GET", f"{L}/{ids[0]}"))
# reminder carries a time; does due follow it?
t = show("create with due 15:30 + reminder 15:00", call("POST", L, {"title": "probe-due+reminder",
    "dueDateTime": {"dateTime": "2026-12-20T15:30:00", "timeZone": "UTC"},
    "isReminderOn": True, "reminderDateTime": {"dateTime": "2026-12-20T15:00:00", "timeZone": "UTC"}}))
if isinstance(t, dict) and "id" in t: show("get due+reminder", call("GET", f"{L}/{t['id']}"))

# --- B. conditional writes ---
t = show("create ifmatch task", call("POST", L, {"title": "probe-ifmatch v0"}))
tid = t["id"]; etag0 = t["@odata.etag"]
show("patch If-Match=current etag", call("PATCH", f"{L}/{tid}", {"title": "probe-ifmatch v1"}, {"If-Match": etag0}))
show("patch If-Match=STALE etag (v0)", call("PATCH", f"{L}/{tid}", {"title": "probe-ifmatch v2-stale"}, {"If-Match": etag0}))
show("patch If-Match=garbage", call("PATCH", f"{L}/{tid}", {"title": "probe-ifmatch v3-garbage"}, {"If-Match": 'W/"AAAAgarbage=="'}))
cur = show("get after patches", call("GET", f"{L}/{tid}"))
show("delete If-Match=STALE etag (v0)", call("DELETE", f"{L}/{tid}", None, {"If-Match": etag0}), ())
show("get after stale delete", call("GET", f"{L}/{tid}"))
# a second task to check DELETE with a current etag (only meaningful if the stale delete was refused)
t2 = show("create ifmatch task 2", call("POST", L, {"title": "probe-ifmatch-del v0"}))
e2 = t2["@odata.etag"]
show("patch task 2 (no If-Match)", call("PATCH", f"{L}/{t2['id']}", {"title": "probe-ifmatch-del v1"}))
show("delete task 2 If-Match=STALE", call("DELETE", f"{L}/{t2['id']}", None, {"If-Match": e2}), ())
g2 = show("get task 2", call("GET", f"{L}/{t2['id']}"))
if isinstance(g2, dict) and "@odata.etag" in g2:
    show("delete task 2 If-Match=current", call("DELETE", f"{L}/{t2['id']}", None, {"If-Match": g2["@odata.etag"]}), ())

show("cleanup: delete list", call("DELETE", f"/me/todo/lists/{lst['id']}"), ())
