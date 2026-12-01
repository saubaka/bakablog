"""Times are stored as UTC 'YYYY-MM-DDTHH:MM:SS' and shown in the site's time zone."""
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from flask import current_app

FMT = '%Y-%m-%dT%H:%M:%S'


def now() -> str:
    return datetime.now(timezone.utc).strftime(FMT)


def tz() -> ZoneInfo:
    return ZoneInfo(current_app.config['TZ'])


def parse(value: str | None) -> datetime | None:
    if not value:
        return None
    return datetime.strptime(value[:19], FMT).replace(tzinfo=timezone.utc)


def local(value: str | None) -> datetime | None:
    d = parse(value)
    return d.astimezone(tz()) if d else None


def from_local_input(value: str) -> str | None:
    """'2026-11-03T09:00' typed in the site's zone -> stored UTC string."""
    if not value:
        return None
    try:
        d = datetime.strptime(value[:16], '%Y-%m-%dT%H:%M').replace(tzinfo=tz())
    except ValueError:
        return None
    return d.astimezone(timezone.utc).strftime(FMT)


def to_local_input(value: str | None) -> str:
    d = local(value)
    return d.strftime('%Y-%m-%dT%H:%M') if d else ''


def full(value: str | None) -> str:
    d = local(value)
    return d.strftime('%Y.%m.%d') if d else ''


def short(value: str | None) -> str:
    d = local(value)
    return d.strftime('%m.%d') if d else ''


def year(value: str | None) -> str:
    d = local(value)
    return d.strftime('%Y') if d else ''
