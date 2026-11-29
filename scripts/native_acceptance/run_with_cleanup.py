"""Record native runner exit and cleanup in the runner's own process/network namespace.

This evidence-only wrapper does not edit or replace acceptance assertions.
"""
import argparse
import datetime
import json
import os
import pathlib
import socket
import subprocess
import sys
import time


def processes():
    result = {}
    for entry in pathlib.Path('/proc').iterdir():
        if not entry.name.isdigit():
            continue
        try:
            raw = (entry / 'stat').read_text()
            fields = raw.rsplit(') ', 1)[1].split()
            if fields[0] == 'Z':
                continue
            result[int(entry.name)] = {
                'pid': int(entry.name),
                'comm': raw.split('(', 1)[1].rsplit(') ', 1)[0],
                'startTicks': fields[19],
            }
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            pass
    return result


def ports():
    values = {}
    for port in (8127, 8128, 9223):
        with socket.socket() as client:
            client.settimeout(0.5)
            values[str(port)] = client.connect_ex(('127.0.0.1', port))
    return values


parser = argparse.ArgumentParser()
parser.add_argument('--record', required=True, type=pathlib.Path)
parser.add_argument('--log', required=True, type=pathlib.Path)
parser.add_argument('command', nargs=argparse.REMAINDER)
args = parser.parse_args()
command = args.command[1:] if args.command[:1] == ['--'] else args.command
if not command:
    raise SystemExit('Runner command required')
initial_processes = processes()
initial_ports = ports()
if any(code == 0 for code in initial_ports.values()):
    raise SystemExit('A required runner port is already in use in this session')
started = datetime.datetime.now(datetime.timezone.utc).isoformat()
monotonic_start = time.monotonic()
args.log.parent.mkdir(parents=True, exist_ok=True)
with args.log.open('w') as output:
    completed = subprocess.run(command, stdout=output, stderr=subprocess.STDOUT)
remaining = []
for _ in range(20):
    remaining = [value for pid, value in processes().items()
                 if pid not in initial_processes
                 or initial_processes[pid]['startTicks'] != value['startTicks']]
    if not remaining:
        break
    time.sleep(0.1)
final_ports = ports()
record = {
    'format': 'jianghu-native-same-session-execution-v1',
    'runner': pathlib.Path(command[1]).name if len(command) > 1 else command[0],
    'startedUTC': started,
    'finishedUTC': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'elapsedSeconds': round(time.monotonic() - monotonic_start, 3),
    'runnerExitCode': completed.returncode,
    'cleanup': {
        'scope': 'Same process/network namespace as the completed runner',
        'portsBeforeConnectEx': initial_ports,
        'portsAfterConnectEx': final_ports,
        'newNonZombieProcessesRemaining': remaining,
        'confirmed': not remaining and all(code != 0 for code in final_ports.values()),
    },
}
args.record.write_text(json.dumps(record, indent=2) + '\n')
print(json.dumps(record), flush=True)
sys.exit(completed.returncode if completed.returncode else (0 if record['cleanup']['confirmed'] else 1))
