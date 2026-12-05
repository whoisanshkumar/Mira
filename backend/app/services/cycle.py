from datetime import date, timedelta

AVG_CYCLE_LENGTH = 28
AVG_PERIOD_LENGTH = 5
LUTEAL_PHASE_LENGTH = 14  # ovulation ≈ cycle_len - 14


def last_period_start(logs) -> date | None:
    """Most recent period start from cycle logs."""
    period_days = sorted({lg.logged_on for lg in logs if lg.is_period and lg.logged_on <= date.today()}, reverse=True)
    if not period_days:
        return None
    # walk back to the first day of the current streak
    start = period_days[0]
    streak = set(period_days)
    while start - timedelta(days=1) in streak:
        start -= timedelta(days=1)
    return start


def predict(last_start: date | None, today: date | None = None,
            cycle_len: int = AVG_CYCLE_LENGTH, period_len: int = AVG_PERIOD_LENGTH) -> dict:
    today = today or date.today()
    # Do not extrapolate a current phase from old or future records.
    if last_start is None or last_start > today or (today - last_start).days > 45:
        return {"has_data": False, "period_length": period_len, "avg_cycle_length": cycle_len}

    days_since = (today - last_start).days
    if days_since < 0:
        # future-dated entry; treat as day 1
        cycle_day = 1
    else:
        cycle_day = days_since + 1

    # roll forward into the current cycle
    next_start = last_start
    while next_start <= today:
        next_start += timedelta(days=cycle_len)
    next_start -= timedelta(days=cycle_len)

    cycle_day = (today - next_start).days + 1
    ovulation_day = cycle_len - LUTEAL_PHASE_LENGTH  # e.g. day 14 of 28
    fertile_start_day = max(period_len + 1, ovulation_day - 5)
    fertile_end_day = ovulation_day + 1

    if cycle_day <= period_len:
        phase = "menstrual"
        phase_note = "Rest, hydrate, and be gentle with yourself. Iron-rich food helps."
    elif cycle_day < fertile_start_day:
        phase = "follicular"
        phase_note = "This is an estimated phase; individual experiences vary."
    elif cycle_day <= fertile_end_day:
        phase = "ovulatory"
        phase_note = "This is an estimated fertile window, not a confirmation of ovulation."
    else:
        phase = "luteal"
        phase_note = "This is an estimated phase; individual experiences vary."

    days_until_next = (next_start + timedelta(days=cycle_len) - today).days
    fertile_start = next_start + timedelta(days=fertile_start_day - 1)
    fertile_end = next_start + timedelta(days=fertile_end_day - 1)
    is_fertile = fertile_start_day <= cycle_day <= fertile_end_day

    return {
        "has_data": True,
        "cycle_day": cycle_day,
        "phase": phase,
        "phase_note": phase_note,
        "days_until_next": days_until_next,
        "next_period": next_start + timedelta(days=cycle_len),
        "fertile_start": fertile_start,
        "fertile_end": fertile_end,
        "is_fertile": is_fertile,
        "period_length": period_len,
        "avg_cycle_length": cycle_len,
    }


def context_summary(pred: dict, recent_logs, name: str, all_logs=None) -> dict:
    """Compact cycle context fed into the AI prompt."""
    recent = sorted(recent_logs, key=lambda l: l.logged_on, reverse=True)[:7]
    all_logs = all_logs if all_logs is not None else recent_logs
    period_dates = sorted({log.logged_on for log in all_logs if log.is_period and log.logged_on <= date.today()})
    day_set = set(period_dates)
    starts = [d for d in period_dates if d - timedelta(days=1) not in day_set]
    recent_starts = starts[-6:]
    return {
        "name": name,
        "recorded_period_starts": len(starts),
        "last_recorded_period_start": starts[-1].isoformat() if starts else None,
        "recent_recorded_starts": [d.isoformat() for d in recent_starts],
        "recorded_start_intervals_days": [(b - a).days for a, b in zip(recent_starts, recent_starts[1:])],
        "cycle_day": pred.get("cycle_day"),
        "phase": pred.get("phase"),
        "phase_note": pred.get("phase_note"),
        "days_until_next_period": pred.get("days_until_next"),
        "is_fertile_window": pred.get("is_fertile"),
        "recent_symptoms": sorted({s for lg in recent for s in (lg.symptoms or [])}),
        "recent_moods": [lg.mood for lg in recent if lg.mood],
        "last_notes": [lg.notes for lg in recent if lg.notes][:2],
    }
