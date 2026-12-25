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
GameWeather.html Explore.html desk.css mobile.css mobile.js start.js site.js explore.js defense.js theme.js app.js
compare.js matchups.js charts.js board.js weather.js game-weather.js""".split()
for name in files:
    text = Path(name).read_text().replace("fourth-and-forecast.html","index.html")
    text = re.sub(r"Run Refresh\.command [^.]+\.", "Updates automatically every four hours.", text)
    if "Refresh.command" in text:
        raise ValueError(name)
    if name.endswith('.html'):
        text = text.replace('href=desk.css>', 'href=desk.css><link rel=stylesheet href=mobile.css>')
        if name in ('fourth-and-forecast.html','Midnight.html'):
            text = text.split('<script src=snapshot.js>')[0] + '<script src=start.js data-source="snapshot.js"></script></body></html>'
        else:
            text = text.replace('</body>', '<script src=mobile.js></script></body>')
    (out/name).write_text(text)
shutil.copyfile(out/"fourth-and-forecast.html",out/"index.html")
shutil.copyfile(snapshot,out/snapshot)
shutil.copytree("assets",out/"assets",dirs_exist_ok=True)

# Search metadata only. Keep the ranking signal without downloading game logs.
directory = {key: data[key] for key in ('year', 'week', 'stamp', 'updated', 'teams')}
directory.update(directory=True, schedule={}, defense={}, players={
    key: dict(name=p['name'], team=p['team'], pos=p['pos'], missed=p.get('missed'),
              extra={'length': len(p['extra'])}, stats={})
    for key, p in players.items()
})
(out/'directory.js').write_text('const D=' + json.dumps(directory, separators=(',', ':')).replace('<',r'\u003c') + ';')
