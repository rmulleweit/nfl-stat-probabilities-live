import json
import os
import urllib.request
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo
import model

SCHEDULE_URL = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
TEAM_NAMES = {
    "ARI": "Arizona Cardinals", "ATL": "Atlanta Falcons", "BAL": "Baltimore Ravens", "BUF": "Buffalo Bills",
    "CAR": "Carolina Panthers", "CHI": "Chicago Bears", "CIN": "Cincinnati Bengals", "CLE": "Cleveland Browns",
    "DAL": "Dallas Cowboys", "DEN": "Denver Broncos", "DET": "Detroit Lions", "GB": "Green Bay Packers",
    "HOU": "Houston Texans", "IND": "Indianapolis Colts", "JAX": "Jacksonville Jaguars", "KC": "Kansas City Chiefs",
    "LA": "Los Angeles Rams", "LAC": "Los Angeles Chargers", "LV": "Las Vegas Raiders", "MIA": "Miami Dolphins",
    "MIN": "Minnesota Vikings", "NE": "New England Patriots", "NO": "New Orleans Saints", "NYG": "New York Giants",
    "NYJ": "New York Jets", "PHI": "Philadelphia Eagles", "PIT": "Pittsburgh Steelers", "SEA": "Seattle Seahawks",
    "SF": "San Francisco 49ers", "TB": "Tampa Bay Buccaneers", "TEN": "Tennessee Titans", "WAS": "Washington Commanders",
}




# ---------------- Game data ----------------
HEADERS = {"User-Agent": "nfl-stat-probabilities (github.com/rmulleweit/nfl-stat-probabilities)"}


# ---------------- Weather forecast ----------------
def fetch_json(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=10) as r:
        return json.load(r)


def forecast_open_meteo(lat, lon, day, kickoff):
    """Main forecast source: Open-Meteo, hourly, in °F, mph and inches."""
    end = date.fromisoformat(day)+timedelta(days=1)
    url = (f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
           f"&hourly=temperature_2m,wind_speed_10m,precipitation,snowfall&temperature_unit=fahrenheit"
           f"&wind_speed_unit=mph&precipitation_unit=inch"
           f"&timezone=America%2FNew_York&start_date={day}&end_date={end}")
    hourly = fetch_json(url)["hourly"]
    i = hourly["time"].index(f"{day}T{kickoff[:2]}:00")
    def total(key):
        # Hourly accumulation covers the preceding hour.
        values=hourly[key][i+1:i+5]
        return sum(values) if len(values)==4 and None not in values else None
    if hourly["temperature_2m"][i] is None or hourly["wind_speed_10m"][i] is None:
        raise ValueError("missing kickoff observations")
    hours=[]
    for j in range(max(0,i-1),min(i+5,len(hourly['time'])-1)):
        hours.append(dict(time=hourly['time'][j],temp=hourly['temperature_2m'][j],
                          wind=hourly['wind_speed_10m'][j],precip=hourly['precipitation'][j+1],
                          snow=hourly['snowfall'][j+1]))
    return {"source": "Open-Meteo", "hours":hours, "temp": hourly["temperature_2m"][i], "wind": hourly["wind_speed_10m"][i],
            "precip": total("precipitation"),
            "snow": total("snowfall")}


def forecast_met_no(lat, lon, day, kickoff):
    """Backup forecast source: the Norwegian Meteorological Institute (met.no), in °C, m/s and mm."""
    data = fetch_json(f"https://api.met.no/weatherapi/locationforecast/2.0/compact?lat={lat:.3f}&lon={lon:.3f}")
    start = datetime.fromisoformat(f"{day}T{kickoff[:2]}:00").replace(tzinfo=ZoneInfo("America/New_York"))
    start = start.astimezone(timezone.utc)
    steps = [(datetime.fromisoformat(t["time"].replace("Z", "+00:00")), t["data"]) for t in data["properties"]["timeseries"]]
    before = [s for s in steps if s[0] <= start]
    if not before or start - before[-1][0] > timedelta(hours=6):
        raise ValueError("game is too far out for the met.no forecast")
    at_kickoff = before[-1][1]
    window = [d for t, d in steps if start <= t < start + timedelta(hours=4)]
    if len(window)==4 and all("next_1_hours" in d for d in window):
        mm = sum(d["next_1_hours"]["details"].get("precipitation_amount", 0) for d in window)
    else:       # only 6-hour totals this far out: use 4/6 of the block that holds kickoff
        mm = at_kickoff["next_6_hours"]["details"].get("precipitation_amount", 0) * 4 / 6
    temp_c = at_kickoff["instant"]["details"]["air_temperature"]
    precip = mm / 25.4
    hours=[]
    for instant,entry in steps:
        if not start-timedelta(hours=1)<=instant<=start+timedelta(hours=4) or 'next_1_hours' not in entry:
            continue
        obs=entry['instant']['details']
        rain=entry['next_1_hours']['details'].get('precipitation_amount')
        hours.append(dict(time=instant.astimezone(ZoneInfo('America/New_York')).strftime('%Y-%m-%dT%H:00'),
                          temp=obs['air_temperature']*9/5+32,wind=obs['wind_speed']*2.237,
                          precip=None if rain is None else rain/25.4,snow=None))
    return {"source": "met.no", "hours":hours, "temp": temp_c * 9 / 5 + 32, "wind": at_kickoff["instant"]["details"]["wind_speed"] * 2.237,
            "precip": precip, "snow": precip * 10 if temp_c <= 0 else 0.0}   # about 10 in of snow per inch of water


def get_forecast(team, day, kickoff):
    """Temperature (°F) and wind (mph) at kickoff, plus rain and snow (inches) over the first 4 hours.
    Tries Open-Meteo, then met.no. A failure raises an error, so it isn't saved and is tried again next time."""
    lat, lon = model.STADIUMS[team]
    try:
        return forecast_open_meteo(lat, lon, day, kickoff)
    except Exception:
        return forecast_met_no(lat, lon, day, kickoff)


