"""Export current Storage objects; never logs keys or object names."""
import hashlib
import json
import os
from pathlib import Path
from urllib.parse import quote, urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *_args, **_kwargs):
        return None

def export_storage(origin, key, destination, request=None):
    parsed = urlsplit(origin)
    if parsed.scheme != "https" or parsed.username or parsed.password or parsed.query or parsed.fragment or parsed.path not in ("", "/"):
        raise ValueError("Use the HTTPS Supabase project origin.")
    destination = Path(destination)
    destination.mkdir(parents=True, exist_ok=True)
    def call(path, body=None):
        req = Request(origin.rstrip("/") + "/storage/v1/" + path,
                      data=json.dumps(body).encode() if body is not None else None,
                      headers={"Authorization": "Bearer " + key, "apikey": key, "Content-Type": "application/json"})
        with (request(req) if request else build_opener(NoRedirect).open(req, timeout=60)) as response:
            return response.read()
    buckets = json.loads(call("bucket"))
    if not isinstance(buckets, list):
        raise ValueError("Invalid Storage bucket list.")
    files = []
    for bucket in buckets:
        bucket_id = bucket["id"]
        pending, visited = [""], set()
        while pending:
            prefix = pending.pop()
            if prefix in visited:
                raise ValueError("Repeated Storage directory.")
            visited.add(prefix)
            offset = 0
            while True:
                rows = json.loads(call("object/list/" + quote(bucket_id, safe=""),
                                       {"prefix": prefix, "limit": 1000, "offset": offset, "sortBy": {"column": "name", "order": "asc"}}))
                if not isinstance(rows, list):
                    raise ValueError("Invalid Storage object list.")
                for row in rows:
                    name = prefix + row["name"]
                    if row.get("id") is None:
                        pending.append(name + "/")
                    else:
                        payload = call("object/authenticated/" + quote(bucket_id, safe="") + "/" + quote(name, safe="/"))
                        local_name = hashlib.sha256((bucket_id + "/" + name).encode()).hexdigest()
                        (destination / local_name).write_bytes(payload)
                        files.append({"bucket": bucket_id, "name": name, "file": local_name,
                                      "sha256": hashlib.sha256(payload).hexdigest(), "size": len(payload)})
                if len(rows) < 1000:
                    break
                offset += len(rows)
    (destination / "manifest.json").write_text(json.dumps({"buckets": buckets, "objects": files}), encoding="utf-8")
    return len(files)

if __name__ == "__main__":
    try:
        count = export_storage(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"], "out/recovery/storage")
        print(f"Storage backup complete: {count} current objects.")
    except Exception:
        raise SystemExit("Storage backup failed; no successful backup will be published.")
