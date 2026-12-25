from forecast import *
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import pandas as pd
import weather_effects as wx
import model, sys, fixtures, touchdowns, defense, defense_model

os.chdir(Path(__file__).resolve().parent)
now=datetime.now(ZoneInfo('America/New_York'))
replay='--replay' in sys.argv
if replay:
    # Verify the saved forecast against the matching cached NFL files.
    saved=json.loads(Path('snapshot.js').read_text()[8:-1])
    now=datetime.fromtimestamp(saved['updated'],now.tzinfo)
year=now.year-int(now.month<9)
years=range(2021,year+1)
folder=Path('data')
folder.mkdir(exist_ok=True)
def fetch(name,url):
    path=folder/name
    if replay:
        if not path.exists():raise FileNotFoundError(path)
        return
    if path.exists() and ('--cached' in sys.argv or str(year) not in name and name!='games.csv'):
        return
    temp=path.with_suffix('.part')
    with urllib.request.urlopen(url,timeout=60) as response:
        temp.write_bytes(response.read())
    if name.endswith('csv'):
        assert 'game_id' in pd.read_csv(temp,nrows=1)
    else:
        pd.read_parquet(temp,columns=model.KEEP_COLUMNS)
    temp.replace(path)

for y in years:
    fetch(f'stats_player_week_{y}.parquet',model.DATA_URL.format(year=y))
fetch('games.csv',SCHEDULE_URL)
model.KEEP_COLUMNS=list(dict.fromkeys(model.KEEP_COLUMNS+['headshot_url','attempts','passing_interceptions','targets']))
df=model.load_data(years,folder)
games=pd.read_csv(folder/'games.csv',low_memory=False)
games=games[games.season>=2021]
schedule=games[(games.season==year)&games.home_score.isna()].sort_values('gameday')
nextgames={}
events=[]
for g in schedule.itertuples():
    if pd.isna(g.gametime): continue
    start=datetime.fromisoformat(g.gameday+'T'+g.gametime).replace(tzinfo=now.tzinfo)
    if start<=now or (g.home_team in nextgames and g.away_team in nextgames): continue
    event=dict(id=g.game_id,kickoff=int(start.timestamp()),roof=g.roof if pd.notna(g.roof) else '',home=g.home_team,away=g.away_team,date=start.strftime('%a %b %-d · %-I:%M %p ET'),week=g.week,
               weather='indoor' if g.roof in ('dome','closed') else 'unknown',venue=g.stadium if pd.notna(g.stadium) else '')
    events.append(event)
    for team in [g.home_team,g.away_team]: nextgames.setdefault(team,event)
    if g.location=='Home' and g.roof in ('outdoors','open'):event['args']=[g.home_team,g.gameday,g.gametime]
def weather(e):
    if 'args' not in e:return
    try:
        f=get_forecast(*e.pop('args'))
        e['weather']=str(model.weather_group(['outdoors'],[f['temp']],[f['wind']])[0])
        e['conditions']=f
        e['forecast']=f"{f['temp']:.0f}°F · {f['wind']:.0f} mph · {f['source']}"
    except Exception as err:print('Forecast unavailable',err)
if replay:
    events=saved['events']
    nextgames=saved['games']
else:
    with ThreadPoolExecutor(4) as pool:list(pool.map(weather,events))
observations={}
archive=folder/'game_precip.csv'
wet=pd.read_csv(archive).set_index('game_id').to_dict('index') if archive.exists() else {}
for row in games[games.home_score.notna()].itertuples():
    observations[row.game_id]=dict(temp=row.temp if pd.notna(row.temp) else None,
        wind=row.wind if pd.notna(row.wind) else None,roof=row.roof if pd.notna(row.roof) else '',
        day=row.gameday,**wet.get(row.game_id,{}))
past_weather=wx.historical(observations)
# Reuse the same objects for the schedule and player pages during a replay.
events_by_id={g['id']:g for g in events}
nextgames={team:events_by_id[g['id']] for team,g in nextgames.items()}
for event in events:
    event['effects']={}
    event['weatherInputs']=[name for name,v in zip(wx.FEATURES,wx.conditions(event)) if v]
active=df[(df.season==year)&df.position.isin(['QB','RB','TE','WR'])]
latest=active.groupby('player_id').tail(1)
weeks=active.groupby('team').week.max()
players={}
roster=folder/'roster.parquet'
if not replay and '--cached' not in sys.argv:
    try:
        with urllib.request.urlopen(f'https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_{year}.parquet',timeout=20) as res:
            roster.write_bytes(res.read())
    except OSError: pass
numbers={}
if roster.exists():
    r=pd.read_parquet(roster)
    numbers={(a.gsis_id,a.team):int(a.jersey_number) for a in r.itertuples() if a.season==year and pd.notna(a.jersey_number)}
extra=active.fillna({k:0 for k in ['attempts','passing_tds','passing_interceptions','targets','receiving_tds','rushing_tds']}).groupby('player_id')
outcomes={}
for g in games[games.home_score.notna()].itertuples():
    for tm,other,diff in [(g.home_team,g.away_team,g.home_score-g.away_score),(g.away_team,g.home_team,g.away_score-g.home_score)]:
        outcomes[f'{g.season}-{g.week}-{other}']=[tm,'@' if tm==g.away_team else '', 'W' if diff>0 else 'L' if diff<0 else 'T']

for r in latest.itertuples():
    a=extra.get_group(r.player_id)
    players[r.player_id]=dict(number=numbers.get((r.player_id,r.team)),extra=a[['attempts','passing_tds','passing_interceptions','targets','receiving_tds','rushing_tds']].values.tolist(),name=r.player_display_name,pos=r.position,team=r.team,
        photo=r.headshot_url if pd.notna(r.headshot_url) else '',stats={},missed=r.week if r.week<weeks[r.team] else 0)
fixtures_by_id=fixtures.schedule_for(games,year)
defensive_games=defense.build_defense(df,fixtures_by_id,year)
signals=defense_model.signals(defensive_games)
settings=json.loads(Path('settings.json').read_text())
for stat,(column,positions) in model.STATS.items():
    s=settings[stat]
    args=(column,positions,s['half_life'],s['prior_games'])
    rule=s.get("defense")
    fixtures.reconstruct(fixtures_by_id,df,games,year,stat,args,s["adjust"],signals,rule)
    td=stat in touchdowns.STATS
    prior=df[df.season<year].groupby('position')[column].mean().to_dict() if td else None
    rows,prior=model.add_expected(df,*args,prior=prior)
    past=rows.season<year
    cond=model.game_conditions(rows,games)
    factors=model.learn_factors(rows,cond,[k for k in s['adjust'] if k!='weather'],past)
    train=model.apply_factors(rows,cond,factors)[past].copy()
    weights=wx.fit(train,past_weather)
    for g in events:
        g['effects'][stat]=wx.multiplier(wx.conditions(g),weights)
    indoor=wx.multiplier([1,0,0,0,0],weights)
    historical={k:wx.multiplier(v,weights) for k,v in past_weather.items()}
    train['expected']*=train.game_id.map(historical).fillna(1)

    if not td:
        table=model.build_spread(train)
    limit=touchdowns.MAX_LINE if td else {
        "Passing yards":500, "Completions":50, "Rushing yards":250,
        "Carries":40, "Receiving yards":250, "Receptions":25
    }[stat]
    thresholds=np.arange(0,limit+.5,.5)

    def forecast_at(level, position):
        if td:
            probs=touchdowns.prob_at_least(level, thresholds)
            projection=round(level,2)
        else:
            probs=model.prob_at_least(level,position,thresholds,table)
            projection=round(model.projection(level,position,table),1)
        return dict(proj=projection,chance=np.round(probs*100,2).tolist())

    expected=model.current_expected(df,column,positions,prior,*args[2:])
    for pid,h in rows.groupby('player_id'):
        p=players.get(pid)
        if not p or p['pos'] not in positions:continue
        x=expected[pid]
        event=nextgames.get(p['team'])
        if event:
            x*=factors.get('home',{}).get('home' if event['home']==p['team'] else 'away',1)
            x*=event['effects'][stat]
        scenarios={}
        for side in ('away','home'):
            base=expected[pid]*factors.get('home',{}).get(side,1)
            scenarios[side]=forecast_at(base,p['pos'])
        side='home' if event and event['home']==p['team'] else 'away'
        trace=dict(base=float(expected[pid]),adjusted=float(x),
                   venue=factors.get('home',{}).get(side,1) if event else 1,
                   weather=event['effects'][stat] if event else 1)
        alternatives={}
        if rule and len(h)>=3:
            # Keep neutral scenarios intact. Custom games use the same current
            # defensive evidence and never borrow the scheduled team's weather.
            for side_name in ('away','home'):
                neutral=expected[pid]*factors.get('home',{}).get(side_name,1)
                if side_name=='home' and not factors.get('home'):
                    continue
                alternatives[side_name]={}
                for team in TEAM_NAMES:
                    mult=defense_model.multiplier(signals,stat,p['pos'],team,rule)
                    alternatives[side_name][team]=forecast_at(neutral*mult,p['pos'])
            if event and event['week']<=18:
                opponent=event['away'] if event['home']==p['team'] else event['home']
                mult=defense_model.multiplier(signals,stat,p['pos'],opponent,rule)
                trace.update(opponent=opponent,defense=mult,beforeDefense=float(x))
                x*=mult
                trace['adjusted']=float(x)
        if td:
            trace.update(method='poisson',games=len(h))
        else:
            spread=table[p['pos']]
            bucket=int(np.digitize([x],spread['edges'][1:-1])[0])
            trace['sample']=len(spread['ratios'][bucket])
        p['stats'][stat]=dict(trace=trace,scenarios=scenarios,**forecast_at(x,p['pos']),
            history=h[['season','week','opponent_team','actual','game_id']].values.tolist())
        series=p['stats'][stat]
        if alternatives:
            series['byOpponent']=alternatives
        # A bye or rescheduled game can put the same club in two forecast windows.
        # Include known indoor games too, even outside the hourly forecast horizon.
        for gid,game in fixtures_by_id.items():
            if game['score'] or p['team'] not in (game['home'],game['away']):continue
            if event and gid==event['id']:continue
            extra_event=events_by_id.get(gid)
            if not extra_event and game['roof'] not in ('dome','closed'):continue
            factor=extra_event['effects'][stat] if extra_event else indoor
            if factor==1:continue
            side_name='home' if game['home']==p['team'] else 'away'
            opp=game['away'] if side_name=='home' else game['home']
            rate=expected[pid]*factors.get('home',{}).get(side_name,1)*factor
            if alternatives and game['week']<=18:
                rate*=defense_model.multiplier(signals,stat,p['pos'],opp,rule)
            series.setdefault('scheduled',{})[gid]=forecast_at(rate,p['pos'])
data=dict(defense=defensive_games,settings=settings,observations=observations,updated=int(now.timestamp()),weatherProps=[name for name,cfg in settings.items() if 'weather' in cfg['adjust']],schedule=fixtures_by_id,outcomes=outcomes,players=players,teams=TEAM_NAMES,games=nextgames,events=events,year=year,week=int(active.week.max()),stamp=now.strftime('%b %-d, %Y · %-I:%M %p ET'))
if replay:
    if saved['players'].keys()!=players.keys():raise ValueError('Different player list')
    count=0
    for pid,player in players.items():
        before=saved['players'][pid]['stats']
        if before.keys()!=player['stats'].keys():raise ValueError('Different stat coverage')
        for stat,result in player['stats'].items():
            for key in ('proj','chance','scenarios','history'):
                if before[stat][key]!=result[key]:raise ValueError((pid,stat,key))
            count+=1
    print(count,'player-stat forecasts reproduced')
payload=json.dumps(data,allow_nan=False).replace('<',r'\u003c')
Path('data/new.js').write_text('const D='+payload+';')
Path('data/new.js').replace('snapshot.js')
for page in ['Midnight.html','fourth-and-forecast.html']:
    Path(page).write_text(Path('template.html').read_text())
print(len(players),'players ready')
