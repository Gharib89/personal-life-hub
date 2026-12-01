# Q3: how long does an idle calendarView delta link survive?
# init takes one independent delta link per planned age; each check spends one never-used link,
# so no link is refreshed by an earlier check.
import json, sys, time
from g import call
AGES_H = [1, 24, 72, 168, 336, 720]
def fresh_link():
    url = "/me/calendarView/delta?startDateTime=2026-01-01T00:00:00Z&endDateTime=2027-12-31T00:00:00Z"
    while True:
        code, h, d = call("GET", url, None, {"Prefer": "odata.maxpagesize=50"})
        if code != 200: sys.exit(f"{code} {d}")
        if "@odata.deltaLink" in d: return d["@odata.deltaLink"]
        url = d["@odata.nextLink"]
if sys.argv[1] == "init":
    now = time.time()
    json.dump([{"age_h": a, "link": fresh_link(), "taken": now, "used": False} for a in AGES_H], open("delta.json", "w"))
    print("saved", len(AGES_H), "links")
else:
    links = json.load(open("delta.json")); now = time.time()
    for s in links:
        if s["used"] or now - s["taken"] < s["age_h"] * 3600: continue
        code, h, d = call("GET", s["link"]); s["used"] = True
        line = {"checked": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "planned_age_h": s["age_h"],
                "age_h": round((now - s["taken"]) / 3600, 2), "status": code,
                "error": d.get("error") if isinstance(d, dict) else d,
                "changes": len(d.get("value", [])) if isinstance(d, dict) else None}
        print(json.dumps(line)); open("delta-checks.log", "a").write(json.dumps(line) + "\n")
    json.dump(links, open("delta.json", "w"))
