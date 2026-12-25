# NFL Stat Probabilities

[Open NFL Stat Probabilities](https://nfl-stat-probabilities-live.pages.dev/)

How likely is a quarterback to throw for 250 yards this week? Search for a player or team, choose a stat, and move the line to see the model probability alongside recent game results.

![Josh Allen’s probability curve and last 10 games at a line of 250 passing yards](docs/screenshots/player.png)

In this example, Allen reached 250 yards in 5 of his last 10 games. The model estimates a 39.3% chance against Denver. The screenshots show Week 16 of the 2026 season. [See current projections](https://nfl-stat-probabilities-live.pages.dev/).

## Using the dashboard

- **Players** — Select a point on the probability curve or a row in the threshold table. The recent game chart and opponent history update with the line. Choose **Revert to model projection** to return to the opening line.
- **Compare** — Pick two players and a stat to compare projections and recent performances side by side.
- **Matchups** — Open a game to see both teams, player projections, and defensive rankings.
- **Explore** — Filter by position, team, opponent, and probability, then open a player or compare two selections.
- **Game weather** — Follow the link below a player’s name to check hourly conditions, projection changes, and past games in similar weather.

## Screenshots

| Compare players | Game matchups |
| --- | --- |
| [![Josh Allen and Jared Goff at the same passing line](docs/screenshots/compare.png)](docs/screenshots/compare.png) | [![Buffalo and Denver quarterback projections and recent games](docs/screenshots/matchup.png)](docs/screenshots/matchup.png) |
| **Game weather** | **Explore** |
| [![Denver’s hourly forecast and Allen’s results in similar weather](docs/screenshots/weather.png)](docs/screenshots/weather.png) | [![Anytime touchdown probabilities ranked by player](docs/screenshots/explore.png)](docs/screenshots/explore.png) |

Select a screenshot to view it at full size.

## Reading a projection

The projection estimates a player’s stat total. The model probability estimates the chance of reaching or exceeding the selected line. The recent hit rate counts how often the player reached that line in the displayed games. These numbers answer different questions.

The opening line is the highest whole number with a probability above 50% when available. Anytime TD counts rushing and receiving touchdowns. A passing touchdown alone does not count for the passer. Opponent defense adjustments apply to passing TDs and anytime TDs. Weather effects depend on game conditions and forecast availability.

Projections assume the player participates. Check the data timestamp and player availability before interpreting a result.

## Data and updates

[GitHub Actions](https://github.com/rmulleweit/nfl-stat-probabilities-live/actions/workflows/refresh.yml) runs the Python model on pushes to main, on manual runs, and every four hours at 23 minutes past the hour UTC. The public site runs on Cloudflare Pages and loads the latest projection data from GitHub Pages. Refresh the page to see new data after a successful run. Stats can lag completed games while the source feeds update.

- [nflverse](https://github.com/nflverse/nflverse-data) supplies player statistics and rosters. [nfldata](https://github.com/nflverse/nfldata) supplies schedules and results.
- [Open-Meteo](https://open-meteo.com/) and [MET Norway](https://api.met.no/) provide weather forecasts. The historical precipitation archive is stored in `data/game_precip.csv`.

## Run locally

From the repository root, using Python 3.13 on macOS or Linux, run the following commands. The build needs internet access.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python build.py
python publish.py
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [localhost on port 8000](http://127.0.0.1:8000/). To refresh the local data, rerun `python build.py` and `python publish.py`.

## Project structure

| File | Purpose |
| --- | --- |
| `build.py` | Fetches data and generates player projections and the dashboard snapshot |
| `model.py`, `settings.json`, `touchdowns.py` | Estimate stat totals and probabilities |
| `defense.py`, `defense_model.py` | Calculate defensive rankings and matchup adjustments |
| `forecast.py`, `weather_effects.py` | Fetch forecasts and estimate weather effects |
| `template.html`, `desk.css`, JavaScript files | Render the interactive dashboard |
| `publish.py` | Checks the snapshot and packages public files in `dist/` |
