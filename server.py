#!/usr/bin/env python3
"""
Lightweight local web server for the Plagiarism Detection Algorithm Comparison UI.
Uses Python's built-in http.server and invokes the compiled C++ engine
(plagiarism_detector.exe) in --json mode so all metrics and timings come
directly from the C++ implementations of KMP, Rabin-Karp, and LCS.
"""

import argparse
import http.server
import json
import os
import socketserver
import subprocess
import sys
import tempfile
import urllib.parse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UI_DIR = os.path.join(BASE_DIR, "ui")
EXE_NAME = "plagiarism_detector.exe" if os.name == "nt" else "plagiarism_detector"
EXE_PATH = os.path.join(BASE_DIR, EXE_NAME)


def list_sample_txt_files():
    files = []
    for entry in sorted(os.listdir(BASE_DIR)):
        if entry.lower().endswith(".txt") and os.path.isfile(os.path.join(BASE_DIR, entry)):
            files.append(entry)
    return files


def run_cpp_engine(text1: str, text2: str, task: str = "all"):
    if not os.path.exists(EXE_PATH):
        return 500, {
            "error": f"Compiled C++ binary not found at {EXE_PATH}. Run 'make' or g++ to build it first."
        }

    allowed_tasks = {"compare", "all", "benchmarks", "unit1", "unit3"}
    if task not in allowed_tasks:
        task = "all"

    with tempfile.TemporaryDirectory() as tmpdir:
        f1 = os.path.join(tmpdir, "doc1.txt")
        f2 = os.path.join(tmpdir, "doc2.txt")
        with open(f1, "w", encoding="utf-8", errors="replace") as fh:
            fh.write(text1)
        with open(f2, "w", encoding="utf-8", errors="replace") as fh:
            fh.write(text2)

        try:
            proc = subprocess.run(
                [EXE_PATH, "--json", f1, f2, task],
                cwd=BASE_DIR,
                capture_output=True,
                text=True,
                timeout=30,
                encoding="utf-8",
                errors="replace",
            )
        except subprocess.TimeoutExpired:
            return 504, {"error": "C++ engine timed out after 30 seconds."}
        except OSError as exc:
            return 500, {"error": f"Failed to launch C++ engine: {exc}"}

        stdout = proc.stdout.strip()
        if not stdout:
            return 500, {
                "error": f"C++ engine returned empty output (exit code {proc.returncode}). {proc.stderr.strip()}"
            }

        try:
            data = json.loads(stdout)
        except json.JSONDecodeError as exc:
            return 500, {
                "error": f"Invalid JSON from C++ engine: {exc}",
                "raw": stdout[:500],
            }

        if "error" in data:
            return 400, data

        return 200, data


class PlagiarismUIHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=UI_DIR, **kwargs)

    def log_message(self, format, *args):
        # Clean concise console logging
        sys.stderr.write(f"[UI Server] {self.address_string()} - {format % args}\n")

    def _send_json(self, status: int, payload: dict):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/health":
            self._send_json(
                200,
                {
                    "status": "ok",
                    "engineExists": os.path.exists(EXE_PATH),
                    "engine": EXE_NAME,
                    "sampleFiles": list_sample_txt_files(),
                },
            )
            return

        if parsed.path == "/api/files":
            self._send_json(200, {"files": list_sample_txt_files()})
            return

        if parsed.path == "/api/sample":
            qs = urllib.parse.parse_qs(parsed.query)
            f1_name = os.path.basename(qs.get("file1", ["assignment1.txt"])[0])
            f2_name = os.path.basename(qs.get("file2", ["assignment2.txt"])[0])
            p1 = os.path.join(BASE_DIR, f1_name)
            p2 = os.path.join(BASE_DIR, f2_name)
            if not (f1_name.lower().endswith(".txt") and os.path.isfile(p1)):
                self._send_json(404, {"error": f"Sample file not found: {f1_name}"})
                return
            if not (f2_name.lower().endswith(".txt") and os.path.isfile(p2)):
                self._send_json(404, {"error": f"Sample file not found: {f2_name}"})
                return
            with open(p1, "r", encoding="utf-8", errors="replace") as fh1:
                t1 = fh1.read()
            with open(p2, "r", encoding="utf-8", errors="replace") as fh2:
                t2 = fh2.read()
            self._send_json(200, {"file1": f1_name, "file2": f2_name, "text1": t1, "text2": t2})
            return

        if parsed.path == "/":
            self.path = "/index.html"
        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/analyze":
            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                self._send_json(400, {"error": "Invalid Content-Length"})
                return

            if length <= 0 or length > 5 * 1024 * 1024:
                self._send_json(400, {"error": "Request body must be between 1 byte and 5 MB."})
                return

            raw = self.rfile.read(length)
            try:
                payload = json.loads(raw.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                self._send_json(400, {"error": f"Invalid JSON payload: {exc}"})
                return

            text1 = payload.get("text1", "")
            text2 = payload.get("text2", "")
            task = payload.get("task", "all")

            if not isinstance(text1, str) or not isinstance(text2, str):
                self._send_json(400, {"error": "text1 and text2 must be strings."})
                return
            if not text1.strip() or not text2.strip():
                self._send_json(400, {"error": "Both Document 1 and Document 2 must be non-empty."})
                return

            status, result = run_cpp_engine(text1, text2, str(task))
            self._send_json(status, result)
            return

        self._send_json(404, {"error": "Endpoint not found"})


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    parser = argparse.ArgumentParser(description="Start the Plagiarism Detector UI server.")
    parser.add_argument("--host", default="127.0.0.1", help="Host to bind (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8080, help="Port to bind (default: 8080)")
    args = parser.parse_args()

    if not os.path.isdir(UI_DIR):
        print(f"Error: UI directory not found at {UI_DIR}", file=sys.stderr)
        sys.exit(1)

    with ReusableTCPServer((args.host, args.port), PlagiarismUIHandler) as httpd:
        url = f"http://{args.host}:{args.port}"
        print(f"Plagiarism Detection Algorithm Comparison UI running at {url}")
        print(f"C++ Engine: {EXE_PATH} ({'ready' if os.path.exists(EXE_PATH) else 'missing'})")
        print("Press Ctrl+C to stop.")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")


if __name__ == "__main__":
    main()
