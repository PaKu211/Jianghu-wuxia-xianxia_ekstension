"""Launch a copied TauriTavern Windows install with an isolated profile."""

from __future__ import annotations

import base64
import ctypes
import json
import os
import pathlib
import socket
import subprocess
import time
import urllib.request
from ctypes import wintypes

import websocket


HOST = pathlib.Path(os.environ["JH_NATIVE_HOSTS"]).resolve()
APP_ROOT = pathlib.Path(os.environ["JH_TAURI_APP_ROOT"]).resolve()
DATA_ROOT = pathlib.Path(os.environ["JH_TAURI_DATA_ROOT"]).resolve()
PROFILE_ROOT = pathlib.Path(os.environ["JH_TAURI_PROFILE_DIR"]).resolve()
WEBVIEW_ROOT = pathlib.Path(os.environ["WEBVIEW2_USER_DATA_FOLDER"]).resolve()
EXPECTED_EXE_SHA256 = os.environ["JH_TAURI_WINDOWS_EXE_SHA256"].lower()
DEBUG_PORT = int(os.environ.get("JH_TAURI_DEBUG_PORT", "9223"))
EXE = APP_ROOT / "tauritavern.exe"

_user32 = ctypes.windll.user32
_user32.SetWindowPos.argtypes = [
    wintypes.HWND,
    wintypes.HWND,
    ctypes.c_int,
    ctypes.c_int,
    ctypes.c_int,
    ctypes.c_int,
    wintypes.UINT,
]
_user32.SetWindowPos.restype = wintypes.BOOL
_user32.PostMessageW.argtypes = [
    wintypes.HWND,
    wintypes.UINT,
    wintypes.WPARAM,
    wintypes.LPARAM,
]
_user32.PostMessageW.restype = wintypes.BOOL
_user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
_user32.GetWindowThreadProcessId.restype = wintypes.DWORD
_user32.PostThreadMessageW.argtypes = [
    wintypes.DWORD,
    wintypes.UINT,
    wintypes.WPARAM,
    wintypes.LPARAM,
]
_user32.PostThreadMessageW.restype = wintypes.BOOL


class CdpInspector:
    """Minimal Chrome DevTools Protocol client for the app's WebView2 page."""

    def __init__(self, url: str):
        self.ws = websocket.create_connection(
            url, timeout=20, suppress_origin=True, enable_multithread=True
        )
        self.sequence = 0
        self.events = []
        self.call("Runtime.enable")
        self.call("Console.enable")
        self.call("Page.enable")

    def call(self, method: str, params: dict | None = None, timeout: float = 20):
        self.sequence += 1
        command_id = self.sequence
        self.ws.settimeout(timeout)
        self.ws.send(
            json.dumps(
                {
                    "id": command_id,
                    "method": method,
                    "params": params or {},
                }
            )
        )
        while True:
            message = json.loads(self.ws.recv())
            if message.get("id") == command_id:
                if "error" in message:
                    raise RuntimeError(json.dumps(message["error"]))
                return message.get("result", {})
            self.events.append(message)

    def eval(self, expression: str):
        result = self.call(
            "Runtime.evaluate",
            {
                "expression": expression,
                "returnByValue": True,
                "awaitPromise": False,
            },
        )
        if "exceptionDetails" in result:
            detail = result["exceptionDetails"]
            raise RuntimeError(detail.get("text") or json.dumps(detail))
        return result.get("result", {}).get("value")

    def async_eval(self, expression: str, timeout: float = 45):
        self.eval(
            "globalThis.__JH_NATIVE_RESULT={pending:true};"
            "Promise.resolve().then(()=>("
            + expression
            + ")).then(value=>{globalThis.__JH_NATIVE_RESULT={value}},"
            "error=>{globalThis.__JH_NATIVE_RESULT={error:String(error),"
            "stack:error?.stack}});void 0"
        )
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            result = self.eval("globalThis.__JH_NATIVE_RESULT")
            if not result.get("pending"):
                if result.get("error"):
                    raise RuntimeError(
                        result["error"] + "\n" + (result.get("stack") or "")
                    )
                return result.get("value")
            time.sleep(0.1)
        raise TimeoutError(expression[:120])

    def wait(self, expression: str, timeout: float = 45):
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            if self.eval(expression):
                return
            time.sleep(0.1)
        raise TimeoutError(expression)

    def click(self, selector: str):
        return self.eval(
            "(()=>{const e=document.querySelector("
            + json.dumps(selector)
            + ');if(!e||e.disabled)throw Error("Unavailable control");'
            "e.scrollIntoView({block:'center'});e.click();return true;})()"
        )

    def fill(self, selector: str, value: str):
        return self.eval(
            "(()=>{const e=document.querySelector("
            + json.dumps(selector)
            + ');if(!e||e.disabled)throw Error("Unavailable input");e.value='
            + json.dumps(value)
            + ';e.dispatchEvent(new Event("input",{bubbles:true}));'
            'e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()'
        )

    def screenshot(self, path: pathlib.Path):
        result = self.call(
            "Page.captureScreenshot",
            {"format": "png", "fromSurface": True, "captureBeyondViewport": False},
        )
        path.write_bytes(base64.b64decode(result["data"]))

    def close(self):
        self.ws.close()


class NativeTauri:
    def __init__(self, output):
        self.out = pathlib.Path(output).resolve()
        if (
            not self.out.is_relative_to(HOST)
            or self.out == APP_ROOT
            or self.out.is_relative_to(APP_ROOT)
        ):
            raise RuntimeError("Acceptance evidence must stay outside the app copy")
        self.out.mkdir(parents=True, exist_ok=True)
        self.processes = []
        self.logs = []
        self.ins = None
        self.restart_count = 0
        self.startup_prompt_events = []

    def _validate_isolation(self):
        from tauri_windows_profile import _is_reparse_or_symlink, _sha256

        for path, label in (
            (APP_ROOT, "application root"),
            (DATA_ROOT, "portable data root"),
            (PROFILE_ROOT, "runtime profile root"),
            (WEBVIEW_ROOT, "WebView2 user-data folder"),
        ):
            if not path.is_relative_to(HOST):
                raise RuntimeError(f"{label} must remain inside the disposable workspace")
            if path.exists() and _is_reparse_or_symlink(path):
                raise RuntimeError(f"{label} cannot be a link or reparse point")
        if DATA_ROOT != APP_ROOT / "data" or PROFILE_ROOT != DATA_ROOT / "default-user":
            raise RuntimeError("Runtime paths do not match the disposable portable layout")
        if not EXE.is_file() or not (APP_ROOT / "portable.flag").is_file():
            raise RuntimeError("Disposable portable application copy is incomplete")
        if (APP_ROOT / "tauritavern-runtime.json").exists():
            raise RuntimeError("Unexpected runtime config could redirect the disposable profile")
        if _sha256(EXE) != EXPECTED_EXE_SHA256:
            raise RuntimeError("Disposable executable no longer matches its pinned SHA-256")
        if not DATA_ROOT.is_dir() or not WEBVIEW_ROOT.is_dir():
            raise RuntimeError("Disposable runtime directories must already exist")

    @staticmethod
    def _assert_debug_port_available(port: int):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
            listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 0)
            try:
                listener.bind(("127.0.0.1", port))
            except OSError as error:
                raise RuntimeError(
                    f"Loopback DevTools port {port} is unavailable; refusing to launch"
                ) from error

    def _wait_for_debug_port_release(self, timeout: float = 15):
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            try:
                self._assert_debug_port_available(DEBUG_PORT)
                return
            except RuntimeError:
                time.sleep(0.1)
        raise TimeoutError(
            f"Loopback DevTools port {DEBUG_PORT} remained open after app shutdown"
        )

    @staticmethod
    def _existing_app_processes():
        result = subprocess.run(
            ["tasklist", "/FI", "IMAGENAME eq tauritavern.exe", "/FO", "CSV", "/NH"],
            check=True,
            capture_output=True,
            text=True,
        )
        return [
            line
            for line in result.stdout.splitlines()
            if "tauritavern.exe" in line.lower()
        ]

    def __enter__(self):
        if os.name != "nt":
            raise RuntimeError("The Windows TauriTavern runtime requires Windows")
        self._validate_isolation()
        self._assert_debug_port_available(DEBUG_PORT)
        existing = self._existing_app_processes()
        if existing:
            raise RuntimeError(
                "A TauriTavern process is already running; refusing a possible "
                "single-instance handoff"
            )

        self.env = os.environ.copy()
        scratch = HOST / "process-profile"
        appdata = scratch / "roaming"
        localappdata = scratch / "local"
        temp = scratch / "temp"
        for path in (appdata, localappdata, temp):
            path.mkdir(parents=True, exist_ok=True)
        self.env.update(
            {
                "TAURITAVERN_RUNTIME_MODE": "portable",
                "WEBVIEW2_USER_DATA_FOLDER": str(WEBVIEW_ROOT),
                "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS": (
                    f"--remote-debugging-port={DEBUG_PORT} "
                    "--remote-allow-origins=*"
                ),
                "APPDATA": str(appdata),
                "LOCALAPPDATA": str(localappdata),
                "TEMP": str(temp),
                "TMP": str(temp),
                "JH_TAURI_APP_ROOT": str(APP_ROOT),
                "JH_TAURI_DATA_ROOT": str(DATA_ROOT),
                "JH_TAURI_PROFILE_DIR": str(PROFILE_ROOT),
                "JH_TAURI_WINDOWS_EXE_SHA256": EXPECTED_EXE_SHA256,
                "JH_TAURI_DEBUG_PORT": str(DEBUG_PORT),
            }
        )
        self._start_app("native.log")
        try:
            self.connect()
        except Exception:
            self._stop_app()
            self._close_logs()
            raise
        return self

    def _start_app(self, filename: str):
        log = (self.out / filename).open("w", encoding="utf-8")
        self.logs.append(log)
        process = subprocess.Popen(
            [str(EXE)],
            cwd=APP_ROOT,
            env=self.env,
            stdin=subprocess.DEVNULL,
            stdout=log,
            stderr=subprocess.STDOUT,
            creationflags=subprocess.CREATE_NEW_PROCESS_GROUP,
        )
        self.processes.append(process)
        self.app = process
        return process

    def connect(self):
        endpoint = f"http://127.0.0.1:{DEBUG_PORT}/json/list"
        end = time.monotonic() + 120
        while time.monotonic() < end:
            if self.app.poll() is not None:
                raise RuntimeError(
                    f"Disposable TauriTavern process exited with {self.app.returncode}"
                )
            try:
                with urllib.request.urlopen(endpoint, timeout=1) as response:
                    targets = json.loads(response.read().decode("utf-8"))
                pages = [
                    target
                    for target in targets
                    if target.get("type") == "page"
                    and target.get("webSocketDebuggerUrl")
                    and "tauri"
                    in (target.get("url", "") + " " + target.get("title", "")).lower()
                ]
                if pages:
                    (self.out / "devtools-targets.json").write_text(
                        json.dumps(targets, ensure_ascii=False, indent=2) + "\n",
                        encoding="utf-8",
                    )
                    page = pages[0]
                    self.ins = CdpInspector(page["webSocketDebuggerUrl"])
                    runtime_paths = self.ins.async_eval(
                        "(async()=>{const invoke=globalThis.__TAURI__?.core?.invoke"
                        "||globalThis.__TAURI_INTERNALS__?.invoke;"
                        "if(!invoke)return {available:false};"
                        "return {available:true,paths:await invoke('get_runtime_paths')}})()",
                        timeout=10,
                    )
                    if not runtime_paths.get("available"):
                        # WebView2 may expose its about:blank DevTools target before
                        # Tauri injects the bridge into the application document.
                        self.ins.close()
                        self.ins = None
                        time.sleep(0.25)
                        continue
                    paths = runtime_paths.get("paths") or {}
                    mode = paths.get("mode")
                    data_root = paths.get("dataRoot", paths.get("data_root"))
                    if mode != "portable" or not data_root:
                        raise RuntimeError(
                            "TauriTavern did not confirm portable mode and its data root"
                        )
                    effective_data_root = pathlib.Path(data_root).resolve()
                    if not effective_data_root.is_relative_to(APP_ROOT / "data"):
                        raise RuntimeError(
                            "TauriTavern selected a data root outside the disposable copy"
                        )
                    webview_entries = sorted(item.name for item in WEBVIEW_ROOT.iterdir())
                    if not webview_entries:
                        raise RuntimeError(
                            "WebView2 did not initialize inside its disposable user-data folder"
                        )
                    (self.out / "effective-runtime-paths.json").write_text(
                        json.dumps(
                            {
                                "mode": mode,
                                "dataRoot": str(effective_data_root),
                                "webview2UserDataFolder": str(WEBVIEW_ROOT),
                                "webview2ProfileEntries": webview_entries,
                            },
                            ensure_ascii=False,
                            indent=2,
                        )
                        + "\n",
                        encoding="utf-8",
                    )
                    self._settle_startup_prompt()
                    return self.ins
            except (OSError, ValueError, KeyError, websocket.WebSocketException):
                pass
            time.sleep(0.25)
        raise TimeoutError("Windows WebView2 DevTools page did not become ready")

    def restart(self):
        if self.ins:
            self.ins.close()
            self.ins = None
        if not self._stop_app():
            raise RuntimeError(
                "TauriTavern required forced termination; refusing restart because "
                "an unclean shutdown can trigger Safe Mode"
            )
        self._wait_for_debug_port_release()
        self.restart_count += 1
        self._start_app(f"native-restart-{self.restart_count}.log")
        return self.connect()

    def _settle_startup_prompt(self, timeout: float = 120):
        """Choose normal startup if rapid test restarts trigger the host's safe-mode offer."""
        deadline = time.monotonic() + timeout
        dismissed_offer = None
        state_expression = (
            "(()=>{const host=document.querySelector('#tt-safe-mode');"
            "const root=host?.shadowRoot;return {"
            "safeModeTitle:root?.querySelector('#title')?.textContent?.trim()||null,"
            "normalActionAvailable:!!root?.querySelector('button[name=\"normal\"]'),"
            "promptVisible:!!host,ready:!!globalThis.SillyTavern?.getContext};})()"
        )
        while time.monotonic() < deadline:
            state = self.ins.eval(state_expression)
            if state["promptVisible"]:
                if not state["normalActionAvailable"]:
                    raise RuntimeError(
                        "TauriTavern displayed an unexpected startup/safe-mode "
                        f"dialog: {state['safeModeTitle']!r}"
                    )
                self.ins.eval(
                    "(()=>{const button=document.querySelector('#tt-safe-mode')"
                    ".shadowRoot?.querySelector('button[name=\"normal\"]');"
                    "if(!button)throw Error('Safe Mode normal-start action disappeared');"
                    "button.click();return true;})()"
                )
                dismissed_offer = {
                    "prompt": state["safeModeTitle"],
                    "decision": "Start normally",
                }
                continue
            if state["ready"]:
                if dismissed_offer is not None:
                    self.startup_prompt_events.append(dismissed_offer)
                    (self.out / "startup-prompts.json").write_text(
                        json.dumps(
                            self.startup_prompt_events,
                            ensure_ascii=False,
                            indent=2,
                        )
                        + "\n",
                        encoding="utf-8",
                    )
                return
            time.sleep(0.1)
        raise TimeoutError("TauriTavern startup prompt/readiness did not settle")

    def _window_rows(self):
        rows = []
        callback_type = ctypes.WINFUNCTYPE(
            wintypes.BOOL, wintypes.HWND, wintypes.LPARAM
        )

        def visit(hwnd, _):
            if not _user32.IsWindowVisible(hwnd):
                return True
            length = _user32.GetWindowTextLengthW(hwnd)
            title = ctypes.create_unicode_buffer(length + 1)
            _user32.GetWindowTextW(hwnd, title, length + 1)
            pid = wintypes.DWORD()
            _user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
            rows.append((int(hwnd), int(pid.value), title.value))
            return True

        _user32.EnumWindows(callback_type(visit), 0)
        return rows

    def _app_window(self):
        matches = [
            hwnd
            for hwnd, pid, title in self._window_rows()
            if pid == self.app.pid and "tauritavern" in title.lower()
        ]
        if not matches:
            raise RuntimeError("No visible TauriTavern window owned by the test process")
        return matches[0]

    def resize(self, width, height=900):
        hwnd = self._app_window()
        _user32.ShowWindow(hwnd, 9)
        _user32.SetWindowPos(hwnd, None, 0, 0, width, height, 0x0040)
        time.sleep(0.4)
        dimensions = self.ins.eval("({width:innerWidth,height:innerHeight})")
        for _ in range(3):
            if dimensions["width"] == width:
                break
            rect = wintypes.RECT()
            _user32.GetWindowRect(hwnd, ctypes.byref(rect))
            outer_width = rect.right - rect.left
            outer_height = rect.bottom - rect.top
            _user32.SetWindowPos(
                hwnd,
                None,
                rect.left,
                rect.top,
                outer_width + width - dimensions["width"],
                outer_height + height - dimensions["height"],
                0x0040,
            )
            time.sleep(0.2)
            dimensions = self.ins.eval("({width:innerWidth,height:innerHeight})")
        return dimensions

    def screenshot(self, name):
        self.ins.screenshot(self.out / name)

    def _get_window_name(self, hwnd):
        length = _user32.GetWindowTextLengthW(hwnd)
        title = ctypes.create_unicode_buffer(length + 1)
        _user32.GetWindowTextW(hwnd, title, length + 1)
        return title.value

    def focus_dialog(self, word):
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            for hwnd, _, title in self._window_rows():
                if word.lower() in title.lower():
                    _user32.ShowWindow(hwnd, 9)
                    _user32.SetForegroundWindow(hwnd)
                    return hwnd
            time.sleep(0.1)
        raise TimeoutError(f"Native {word} dialog not found")

    def _send_key(self, virtual_key, key_up=False):
        flags = 0x0002 if key_up else 0
        _user32.keybd_event(virtual_key, 0, flags, 0)

    def _type_text(self, text):
        encoded = text.encode("utf-16-le")
        for index in range(0, len(encoded), 2):
            code_unit = int.from_bytes(encoded[index : index + 2], "little")
            _user32.keybd_event(0, code_unit, 0x0004, 0)
            _user32.keybd_event(0, code_unit, 0x0004 | 0x0002, 0)
            time.sleep(0.001)

    def xdo(self, *args, capture=False):
        if not args:
            raise ValueError("A Windows UI action is required")
        action = args[0]
        if action == "search":
            marker = list(args).index("--name")
            needle = str(args[marker + 1]).lower()
            handles = [
                str(hwnd)
                for hwnd, _, title in self._window_rows()
                if needle == "." or needle in title.lower()
            ]
            result = "\n".join(handles)
            if not result:
                raise subprocess.CalledProcessError(1, args)
            return result if capture else None
        if action == "getwindowname":
            result = self._get_window_name(int(args[1]))
            return result if capture else None
        if action == "windowfocus":
            hwnd = int(args[1])
            _user32.ShowWindow(hwnd, 9)
            _user32.SetForegroundWindow(hwnd)
            return None
        if action == "mousemove":
            _user32.SetCursorPos(int(args[1]), int(args[2]))
            return None
        if action == "click":
            _user32.mouse_event(0x0002, 0, 0, 0, 0)
            _user32.mouse_event(0x0004, 0, 0, 0, 0)
            return None
        if action == "key":
            key = str(args[1]).lower()
            if key == "ctrl+a":
                self._send_key(0x11)
                self._send_key(0x41)
                self._send_key(0x41, key_up=True)
                self._send_key(0x11, key_up=True)
                return None
            virtual_keys = {
                "return": 0x0D,
                "enter": 0x0D,
                "escape": 0x1B,
                "tab": 0x09,
            }
            if key not in virtual_keys:
                raise ValueError(f"Unsupported Windows key: {args[1]}")
            code = virtual_keys[key]
            self._send_key(code)
            self._send_key(code, key_up=True)
            return None
        if action == "type":
            self._type_text(str(args[-1]))
            return None
        if action == "windowsize":
            hwnd = int(args[1])
            _user32.SetWindowPos(
                hwnd, None, 0, 0, int(args[2]), int(args[3]), 0x0040
            )
            return None
        if action == "windowmove":
            hwnd = int(args[1])
            rect = wintypes.RECT()
            _user32.GetWindowRect(hwnd, ctypes.byref(rect))
            _user32.SetWindowPos(
                hwnd,
                None,
                int(args[2]),
                int(args[3]),
                rect.right - rect.left,
                rect.bottom - rect.top,
                0x0040,
            )
            return None
        raise ValueError(f"Unsupported Windows UI action: {action}")

    def save_dialog(self, destination):
        self.focus_dialog("Save")
        self.xdo("key", "ctrl+a")
        self.xdo("type", "--clearmodifiers", "--delay", "1", str(destination))
        self.xdo("key", "Return")
        end = time.monotonic() + 15
        while time.monotonic() < end:
            if pathlib.Path(destination).exists():
                return
            time.sleep(0.1)
        raise TimeoutError("Native Windows Save dialog did not create the destination")

    def _stop_app(self):
        process = getattr(self, "app", None)
        if process is None or process.poll() is not None:
            return True
        try:
            hwnd = self._app_window()
        except RuntimeError:
            hwnd = None
        if hwnd is not None and _user32.PostMessageW(hwnd, 0x0010, 0, 0):
            thread_id = _user32.GetWindowThreadProcessId(hwnd, None)
            try:
                process.wait(timeout=5)
                return True
            except subprocess.TimeoutExpired:
                pass
            # TauriTavern hides its window to the tray on WM_CLOSE. Quit the
            # owning UI message loop instead of killing the app process tree.
            if (
                process.poll() is None
                and thread_id
                and _user32.PostThreadMessageW(thread_id, 0x0012, 0, 0)
            ):
                try:
                    process.wait(timeout=15)
                    return True
                except subprocess.TimeoutExpired:
                    pass
        subprocess.run(
            ["taskkill", "/PID", str(process.pid), "/T", "/F"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=5)
        return False

    def _close_logs(self):
        for log in self.logs:
            if not log.closed:
                log.close()

    def __exit__(self, *_):
        if self.ins:
            try:
                self.ins.close()
            except Exception:
                pass
            self.ins = None
        self._stop_app()
        self._close_logs()
