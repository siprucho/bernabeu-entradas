#!/usr/bin/env python3
"""Arranca Entradas Bernabéu y la abre en el navegador.

    python ejecutar.py                 compila la app y la sirve
    python ejecutar.py --dev           modo desarrollo, con recarga al guardar
    python ejecutar.py --demo          sirve la versión ya compilada, sin Node.js
    python ejecutar.py --puerto 9000   elige otro puerto

Solo usa la biblioteca estándar de Python (3.9 o superior). Si Node.js no está
instalado, sirve la versión ya compilada de la carpeta demo/.
"""
import argparse
import functools
import http.server
import re
import shutil
import socket
import subprocess
import sys
import threading
import webbrowser
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
DEMO = RAIZ / "demo"
DEMO_HTML = "entradas-bernabeu.html"
NODE_MINIMO = (22, 12)
PYTHON = "python" if sys.platform == "win32" else "python3"


def node_disponible():
    """Devuelve la ruta de npm si hay un Node.js válido; si no, explica por qué y devuelve None."""
    node, npm = shutil.which("node"), shutil.which("npm")
    if not node or not npm:
        print("No se ha encontrado Node.js.")
        return None
    salida = subprocess.run([node, "--version"], capture_output=True, text=True).stdout
    version = re.match(r"v(\d+)\.(\d+)", salida)
    if not version or tuple(map(int, version.groups())) < NODE_MINIMO:
        print(f"Hace falta Node.js {NODE_MINIMO[0]}.{NODE_MINIMO[1]} o superior y tienes {salida.strip()}.")
        return None
    return npm


def ejecutar(*orden):
    resultado = subprocess.run(orden, cwd=RAIZ)
    if resultado.returncode:
        sys.exit(f"Ha fallado: {' '.join(orden[1:])}")


def instalar(npm):
    """Instala las dependencias la primera vez y cuando cambia package-lock.json."""
    marca = RAIZ / "node_modules" / ".package-lock.json"
    if not marca.exists() or marca.stat().st_mtime < (RAIZ / "package-lock.json").stat().st_mtime:
        print("Instalando dependencias (solo la primera vez)...")
        ejecutar(npm, "ci")


class Manejador(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # reutiliza conexiones en vez de abrir una por archivo
    pagina = ""

    # Windows puede asociar .js a text/plain, y el navegador rechazaría los módulos.
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".css": "text/css",
        ".woff2": "font/woff2",
    }

    def do_GET(self):
        if self.path.split("?")[0] == "/" and self.pagina:
            self.path = self.path.replace("/", f"/{self.pagina}", 1)
        super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_request(self, code="-", size="-"):
        if int(code) >= 400:
            print(f"Aviso: {code} al pedir {self.path}", flush=True)

    def log_message(self, *_):
        pass


class Servidor(http.server.ThreadingHTTPServer):
    request_queue_size = 64
    daemon_threads = True


def ocupado(puerto):
    """Comprueba también IPv6: otro programa en ::1 no impide abrir el puerto, pero se cruzaría con este."""
    for direccion in ("127.0.0.1", "::1"):
        try:
            with socket.create_connection((direccion, puerto), timeout=0.5):
                return True
        except OSError:
            pass
    return False


def servir(carpeta, pagina, puerto, abrir):
    Manejador.pagina = pagina
    try:
        if ocupado(puerto):
            raise OSError
        servidor = Servidor(("127.0.0.1", puerto), functools.partial(Manejador, directory=str(carpeta)))
    except OSError:
        sys.exit(f"El puerto {puerto} está ocupado. Prueba con: {PYTHON} ejecutar.py --puerto {puerto + 1}")
    url = f"http://127.0.0.1:{puerto}/"  # con «localhost» el navegador podría probar antes otra dirección
    print(f"\nListo: {url}\nPulsa Ctrl+C para parar.", flush=True)
    if abrir:
        threading.Timer(0.5, webbrowser.open, [url]).start()
    with servidor:
        servidor.serve_forever()


def main():
    p = argparse.ArgumentParser(description="Arranca Entradas Bernabéu.")
    modo = p.add_mutually_exclusive_group()
    modo.add_argument("--dev", action="store_true", help="modo desarrollo, con recarga al guardar")
    modo.add_argument("--demo", action="store_true", help="sirve la versión ya compilada, sin Node.js")
    p.add_argument("--puerto", type=int, default=8000, help="puerto local (8000 por defecto)")
    p.add_argument("--sin-navegador", action="store_true", help="no abre el navegador")
    a = p.parse_args()

    npm = None if a.demo else node_disponible()
    if npm is None:
        if a.dev:
            sys.exit("El modo desarrollo lo necesita. Descárgalo en https://nodejs.org")
        if not a.demo:
            print("Se usa la versión ya compilada: no incluirá los cambios que hagas en src/.")
        servir(DEMO, DEMO_HTML, a.puerto, not a.sin_navegador)
        return

    instalar(npm)
    if a.dev:
        orden = [npm, "run", "dev", "--", "--port", str(a.puerto), "--strictPort"]
        ejecutar(*orden, *([] if a.sin_navegador else ["--open"]))
    else:
        print("Compilando...", flush=True)
        ejecutar(npm, "run", "build")
        servir(RAIZ / "dist", "", a.puerto, not a.sin_navegador)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nParado.")
