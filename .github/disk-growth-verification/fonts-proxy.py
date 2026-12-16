
import os
import re
import select
import socket
import socketserver
import sys


class Relay:
    @staticmethod
    def copy(left, right):
        while True:
            ready, _, _ = select.select([left, right], [], [], 25)
            if not ready:
                return
            for source in ready:
                data = source.recv(65536)
                if not data:
                    return
                target = right if source is left else left
                target.sendall(data)


class GoogleFonts(socketserver.StreamRequestHandler):
    def handle(self):
        self.request.settimeout(12)
        line = self.rfile.readline(1024)
        host = re.fullmatch(rb"CONNECT (fonts\.googleapis\.com|fonts\.gstatic\.com):443 HTTP/1\.[01]\r\n", line)
        if not host:
            self.wfile.write(b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            return
        for _ in range(30):
            header = self.rfile.readline(4096)
            if header == b"\r\n":
                break
        else:
            return
        name = host.group(1).decode("ascii")
        try:
            with socket.create_connection((name, 443), timeout=15) as external:
                print("CONNECTED " + name, flush=True)
                self.wfile.write(b"HTTP/1.1 200 Connection established\r\n\r\n")
                Relay.copy(self.request, external)
        except OSError:
            return


class NamespaceProxy(socketserver.BaseRequestHandler):
    def handle(self):
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as host:
            host.connect(sys.argv[2])
            Relay.copy(self.request, host)


if sys.argv[1] == "host":
    os.umask(0o077)
    with socketserver.ThreadingUnixStreamServer(sys.argv[2], GoogleFonts) as server:
        server.daemon_threads = True
        server.serve_forever()
else:
    with socketserver.ThreadingTCPServer(("127.0.0.1", 19285), NamespaceProxy) as server:
        server.daemon_threads = True
        server.serve_forever()
