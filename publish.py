"""Validate the model output and package only the browser files."""
from pathlib import Path
import json, re, shutil
snapshot = Path("snapshot.js")
data = json.loads(snapshot.read_text()[8:-1])
players = data["players"]
count = sum(len(p["stats"]) for p in players.values())
if not players or not count or not data["schedule"]:
    raise ValueError("Incomplete NFL data")
print(data["stamp"], data["week"], len(players), count, "forecasts", sum(bool(e.get("conditions")) for e in data["events"]), "weather reports")
out = Path("dist")
out.mkdir(exist_ok=True)
files = """fourth-and-forecast.html Midnight.html Compare.html Matchups.html Weather.html
GameWeather.html Explore.html desk.css site.js explore.js defense.js theme.js app.js
compare.js matchups.js charts.js board.js weather.js game-weather.js""".split()
for name in files:
    text = Path(name).read_text().replace("fourth-and-forecast.html","index.html")
    text = re.sub(r"Run Refresh\.command [^.]+\.", "Updates automatically every four hours.", text)
    if "Refresh.command" in text:
        raise ValueError(name)
    (out/name).write_text(text)
shutil.copyfile(out/"fourth-and-forecast.html",out/"index.html")
shutil.copyfile(snapshot,out/snapshot)
shutil.copytree("assets",out/"assets",dirs_exist_ok=True)
