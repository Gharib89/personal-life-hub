# Q1: does PATCH /me/events/{id} honour If-Match?
import json, sys
from g import call
def show(label, r, keys=("changeKey", "@odata.etag", "subject")):
    code, h, d = r
    out = {"step": label, "status": code, "ETag-header": h.get("ETag")}
    if isinstance(d, dict):
        out.update({k: d.get(k) for k in keys if k in d})
        if "error" in d: out["error"] = d["error"]
    print(json.dumps(out), flush=True); return d
ev = show("create", call("POST", "/me/events", {"subject": "probe-ifmatch v0",
    "start": {"dateTime": "2026-12-20T10:00:00", "timeZone": "UTC"},
    "end": {"dateTime": "2026-12-20T10:30:00", "timeZone": "UTC"}}))
eid = ev["id"]; etag0 = ev["@odata.etag"]; ck0 = ev["changeKey"]
show("patch If-Match=current etag", call("PATCH", f"/me/events/{eid}", {"subject": "probe-ifmatch v1"}, {"If-Match": etag0}))
show("patch If-Match=STALE etag (v0)", call("PATCH", f"/me/events/{eid}", {"subject": "probe-ifmatch v2-stale"}, {"If-Match": etag0}))
show("patch If-Match=bare stale changeKey", call("PATCH", f"/me/events/{eid}", {"subject": "probe-ifmatch v3-stale-ck"}, {"If-Match": ck0}))
show("patch If-Match=garbage", call("PATCH", f"/me/events/{eid}", {"subject": "probe-ifmatch v4-garbage"}, {"If-Match": 'W/"AAAAgarbage=="'}))
cur = show("get after", call("GET", f"/me/events/{eid}"))
show("delete If-Match=stale etag", call("DELETE", f"/me/events/{eid}", None, {"If-Match": etag0}), ())
show("get after delete attempt", call("GET", f"/me/events/{eid}"))
print(json.dumps({"event_id": eid}))
