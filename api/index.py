"""
Vercel Python serverless entry point.

Vercel looks for an ASGI/WSGI app in api/index.py.
We insert the backend package onto sys.path so the import
works from this file's location without renaming any module.
"""

from __future__ import annotations

import sys
from pathlib import Path

# Make `backend/` importable as a package root.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from app.main import app  # noqa: E402, F401  — Vercel uses this symbol

__all__ = ["app"]
