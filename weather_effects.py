"""Estimate weather effects for each prop from prior seasons, one row per game."""
import numpy as np
import pandas as pd
import model

FEATURES = ("Indoors", "Cold", "High wind", "Rain", "Snow")


def features(roof, temp, wind, precip, snow):
    """Kickoff conditions and first-four-hour precipitation, in US units."""
    if roof in ("dome", "closed"):
        return (1, 0, 0, 0, 0)
    if roof not in ("outdoors", "open"):
        return (0, 0, 0, 0, 0)
    wet = 0 if pd.isna(precip) else min(max(precip, 0) / model.RAIN_IN, 1)
    snowy = 0 if pd.isna(snow) else min(max(snow, 0) / model.SNOW_IN, 1)
    # Precipitation includes melted snow. Use the snow feature for snowy games.
    return (0, int(pd.notna(temp) and temp <= model.COLD_F),
            int(pd.notna(wind) and wind >= model.WINDY_MPH), wet if not snowy else 0, snowy)


def conditions(event):
    f = event.get("conditions", {})
    return features(event["roof"], f.get("temp"), f.get("wind"), f.get("precip"), f.get("snow"))


def historical(observations):
    return {key: features(g["roof"], g["temp"], g["wind"], g.get("precip_in"), g.get("snow_in"))
            for key, g in observations.items()
            if g["roof"] in ("dome", "closed") or
            (g["roof"] in ("outdoors", "open") and g["temp"] is not None and g["wind"] is not None)}


def multiplier(x, weights):
    return float(np.clip(1 + np.dot(x, weights), .8, 1.2))


def fit(rows, observations):
    """Estimate simultaneous effects on actual / expected after venue adjustments.

    Weight by expected production and shrink sparse conditions toward no change.
    The penalty is equivalent to 40 average games per feature.
    """
    totals = rows[rows.games_before >= 1].groupby("game_id")[["actual", "expected"]].sum()
    totals = totals[(totals.expected > 0) & totals.index.isin(observations)]
    if totals.empty:
        return np.zeros(len(FEATURES))
    x = np.array([observations[k] for k in totals.index])
    design = np.column_stack([np.ones(len(x)), x])
    weight = totals.expected.to_numpy()
    penalty = np.diag([0.] + [40 * weight.mean()] * len(FEATURES))
    beta = np.linalg.solve(design.T @ (weight[:, None] * design) + penalty,
                           design.T @ totals.actual.to_numpy())
    return beta[1:] / beta[0] if beta[0] > 0 else np.zeros(len(FEATURES))

