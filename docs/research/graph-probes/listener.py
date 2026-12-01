# Answers Graph's subscription validation and logs every notification.
import http.server, json, sys, time, urllib.parse
LOG = open("notifications.log", "a", buffering=1)
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0)).decode()
        if "validationToken" in q:
            tok = q["validationToken"][0]
            LOG.write(json.dumps({"t": time.time(), "kind": "validation"}) + "\n")
            self.send_response(200); self.send_header("Content-Type", "text/plain"); self.end_headers()
            self.wfile.write(tok.encode()); return
        LOG.write(json.dumps({"t": time.time(), "kind": "notification", "body": body}) + "\n")
        self.send_response(202); self.end_headers()
    def log_message(self, *a): pass
http.server.HTTPServer(("127.0.0.1", 8765), H).serve_forever()
