"""Local exercise server for comparing full and range requests from Machbase READ.

Run with Python 3.10 or later. Listens on 127.0.0.1 and serves only in-memory samples
and the two sample files you explicitly select. Stop with Ctrl+C.
"""
import argparse
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re


def content(args):
    rows = [(i, i * 10) for i in range(1, 20001)]
    result = {
        "/meter.csv": ("id,v\n" + "".join(f"{i},{v}\n" for i, v in rows)).encode(),
        "/meter.jsonl": "".join(json.dumps({"id": i, "v": v}) + "\n" for i, v in rows).encode(),
    }
    if args.mcap:
        result["/frame.mcap"] = args.mcap.read_bytes()
    if args.parquet:
        result["/measurements.parquet"] = args.parquet.read_bytes()
    return {k: (v, '"' + hashlib.sha256(v).hexdigest() + '"') for k, v in result.items()}


def bounds(header, size):
    match = re.fullmatch(r"bytes=(\d*)-(\d*)", header)
    if not match or not any(match.groups()):
        raise ValueError
    start, stop = match.groups()
    if not start:
        start = max(size - int(stop), 0)
        stop = ""
    start = int(start)
    end = min(int(stop) + 1, size) if stop else size
    if start >= end:
        raise ValueError
    return start, end


class Sample(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self.reply(send=True)

    def do_HEAD(self):
        self.reply(send=False)

    def reply(self, send):
        if self.path not in self.server.files:
            self.send_error(404)
            return
        body, etag = self.server.files[self.path]
        if self.headers.get("If-Match", etag) != etag:
            self.send_error(412)
            return
        requested = self.headers.get("Range")
        partial = requested and not self.server.whole
        first, end = 0, len(body)
        if partial:
            try:
                first, end = bounds(requested, len(body))
            except ValueError:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{len(body)}")
                self.end_headers()
                return
        code = 206 if partial else 200
        self.send_response(code)
        self.send_header("Content-Type", "application/octet-stream")
        self.send_header("Content-Length", str(end - first))
        self.send_header("ETag", etag)
        if partial:
            self.send_header("Content-Range", f"bytes {first}-{end-1}/{len(body)}")
        self.end_headers()
        print(f"{self.command} {self.path}  {requested or 'full'}  →  {code}  "
              f"{end - first:,}/{len(body):,} B", flush=True)
        if send:
            try:
                self.wfile.write(body[first:end])
            except (BrokenPipeError, ConnectionResetError):
                pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=18126)
    parser.add_argument("--mcap", type=Path, help="sample frame.mcap")
    parser.add_argument("--parquet", type=Path, help="sample measurements.parquet")
    parser.add_argument("--whole", action="store_true", help="Return the full file even for a Range request.")
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Sample) as server:
        server.files = content(args)
        server.whole = args.whole
        for path in server.files:
            print(f"http://127.0.0.1:{server.server_port}{path}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("Stopping the practice server.")


if __name__ == "__main__":
    main()
