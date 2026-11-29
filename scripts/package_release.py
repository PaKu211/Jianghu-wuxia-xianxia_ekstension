#!/usr/bin/env python3
"""Compatibility entry point: use the current privacy-filtered release builder."""
import pathlib, runpy
if __name__ == '__main__':
    runpy.run_path(str(pathlib.Path(__file__).with_name('package_main_release.py')), run_name='__main__')
