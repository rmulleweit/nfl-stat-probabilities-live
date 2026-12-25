"""Pregame defensive factors. Only earlier weeks of this season may contribute."""
from collections import defaultdict

import numpy as np

PRIOR = 8
CAP = 0.15


def factor(signal, weight):
    return 1 + np.clip(signal * weight, -CAP, CAP)


def signals(games):
    """Build pre-week and next-game indexes from defense.build_defense output.

    Each column compares the defense's allowed production with the league.
    A second version discounts the strength of offenses it has already faced.
    A bye never counts as a game, but a position putting up zero does.
    """
    weeks = defaultdict(list)
    for defense, rows in games["teams"].items():
        for row in rows:
            weeks[row["week"]].append((defense, row["opponent"], row["values"]))
    # Parallel arrays for overall production and each offensive position.
    groups = ["All", "QB", "RB", "WR", "TE"]
    shape = (len(groups), len(games["stats"]))
    allowed = defaultdict(lambda: np.zeros(shape))
    scored = defaultdict(lambda: np.zeros(shape))
    correction = defaultdict(lambda: np.zeros(shape))
    n_def, n_off = defaultdict(int), defaultdict(int)
    total, n = np.zeros(shape), 0
    result = {}
    for week in sorted(weeks) + [None]:
        avg = total / max(n, 1)
        for team in games["teams"]:
            count = n_def[team]
            denom = (count + PRIOR) * avg
            excess = allowed[team] - count * avg
            for kind, value in [("raw", excess), ("schedule", excess - correction[team])]:
                signal = np.divide(value, denom, out=np.zeros(shape), where=denom > 0)
                for i, group in enumerate(groups):
                    result[week, team, group, kind] = signal[i]
        if week is None:
            break
        # Estimate every opponent's strength before adding any game this week.
        for team, opp, values in weeks[week]:
            correction[team] += (scored[opp] - n_off[opp] * avg) / (n_off[opp] + 4)
        for team, opp, values in weeks[week]:
            x = np.array([values[g] for g in groups], float)
            allowed[team] += x
            scored[opp] += x
            n_def[team] += 1
            n_off[opp] += 1
            total += x
            n += 1
    return result


def multiplier(index, stat, position, team, rule, week=None):
    """Use week=None for a forecast after the last recorded week."""
    import model
    group = position if rule["group"] == "position" else "All"
    row = index.get((week, team, group, rule["kind"]))
    if row is None:
        return 1.0
    return float(factor(row[list(model.STATS).index(stat)], rule["weight"]))
