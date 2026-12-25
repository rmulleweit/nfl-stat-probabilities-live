"""Regular-season production allowed by each defense in completed games."""
import model


def build_defense(df, schedule, year):
    # Work from all player rows, including players who changed teams.
    # A position with no touches still counts as a zero in the team game.
    columns = [col for col, _ in model.STATS.values()]
    rows = df[(df.season == year) & (df.season_type == "REG")]
    totals = rows.groupby(["game_id", "team"])[columns].sum()
    splits = rows.groupby(["game_id", "team", "position"])[columns].sum()
    games = {}
    for game_id, game in schedule.items():
        away, home = game["away"], game["home"]
        if not game["score"] or not all((game_id, t) in totals.index for t in (away, home)):
            continue
        for defense, offense in [(home, away), (away, home)]:
            values = {"All": totals.loc[(game_id, offense)].tolist()}
            for pos in ("QB", "RB", "WR", "TE"):
                key = (game_id, offense, pos)
                values[pos] = splits.loc[key].tolist() if key in splits.index else [0] * len(columns)
            games.setdefault(defense, []).append(dict(game=game_id, opponent=offense,
                                                      week=game["week"], values=values))
    return dict(stats=list(model.STATS), teams=games)

