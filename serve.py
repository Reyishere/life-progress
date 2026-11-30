"""Local server for Life Progress.

Serves this folder at http://localhost:8765 and tells the browser not to cache
the files, so app updates show up on a normal refresh.
"""
import functools
import http.server
import os

PORT = 8765
ROOT = os.path.dirname(os.path.abspath(__file__))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".webmanifest": "application/manifest+json",
        ".js": "text/javascript",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache, must-revalidate")
        super().end_headers()


class QuietHandler(NoCacheHandler):
    def log_message(self, format, *args):
        pass  # keep the window clean


class ExclusiveServer(http.server.ThreadingHTTPServer):
    # Python's default lets a second server share the port on Windows; we want
    # a second launch to notice the app is already running instead.
    allow_reuse_address = False

    def server_bind(self):
        import socket
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


if __name__ == "__main__":
    handler = functools.partial(QuietHandler, directory=ROOT)
    try:
        httpd = ExclusiveServer(("localhost", PORT), handler)
    except OSError:
        # Port taken: most likely Life Progress is already running, which is fine.
        print(f"Life Progress is already running at http://localhost:{PORT}")
        raise SystemExit(0)
    with httpd:
        print(f"Life Progress is running at http://localhost:{PORT}")
        print("Keep this window open while you use the app. Close it to stop.")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
