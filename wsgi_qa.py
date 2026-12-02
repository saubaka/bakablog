"""A separate instance for browser QA: its own data folder, so checks never touch the dev data."""
import os
from pathlib import Path

os.environ.setdefault('BLOG_DATA', str(Path(__file__).resolve().parent / 'data-qa'))

from app import create_app  # noqa: E402

app = create_app({'SAMPLE_POST': False})  # the QA data is exactly what `flask seed` writes
