"""Touchdown props for the NFL stat model.

Use the same weighted player history, position averages and game adjustments
as the other stats. Touchdowns are whole counts, so a line of 0.5 needs one
touchdown, and 1.5 needs two.
"""

import numpy as np

STATS = {
    "Passing TDs": ("passing_tds", ["QB"]),
    "Receiving TDs": ("receiving_tds", ["WR", "TE", "RB"]),
    "Rushing TDs": ("rushing_tds", ["RB", "QB"]),
    "Anytime TD": ("scoring_tds", ["QB", "RB", "WR", "TE"]),
}

MAX_LINE = 7


def prob_at_least(expected, thresholds):
    """Poisson chance of reaching each line, using expected TDs per game."""
    if not np.isfinite(expected) or expected < 0:
        raise ValueError("Expected touchdowns must be finite and nonnegative")
    needed = np.maximum(0, np.ceil(thresholds)).astype(int)
    # Start with P(0). Each next probability is P(k - 1) * expected / k.
    # For 2+ TDs, subtract P(0) and P(1) from 1.
    chance = np.ones(int(needed.max(initial=0)) + 1)
    exact = np.exp(-expected)
    for k in range(1, len(chance)):
        chance[k] = max(0.0, chance[k - 1] - exact)
        exact *= expected / k
    return chance[needed]

