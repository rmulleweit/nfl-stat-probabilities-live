"""Season schedule and pre-game reconstructions for the game browser."""
import pandas as pd
import model
import touchdowns
import defense_model

def schedule_for(games, year):
    schedule={}
    for g in games[games.season==year].sort_values(['gameday','gametime']).itertuples():
        schedule[g.game_id]=dict(id=g.game_id,week=g.week,away=g.away_team,home=g.home_team,
            temp=float(g.temp) if pd.notna(g.temp) else None,wind=float(g.wind) if pd.notna(g.wind) else None,
            day=g.gameday,time=g.gametime if pd.notna(g.gametime) else None,
            venue=g.stadium if pd.notna(g.stadium) else '',roof=g.roof if pd.notna(g.roof) else '',
            score=[int(g.away_score),int(g.home_score)] if pd.notna(g.home_score) else None,box={})
    return schedule

def reconstruct(schedule,df,games,year,stat,args,adjust,signals,rule):
    # Freeze the population prior and spread at the end of the previous season.
    prior=df[df.season<year].groupby('position')[args[0]].mean().to_dict()
    rows,_=model.add_expected(df,*args,prior=prior)
    past=rows.season<year
    conditions=model.game_conditions(rows,games)
    factors=model.learn_factors(rows,conditions,adjust,past)
    td=stat in touchdowns.STATS
    if not td:
        table=model.build_spread(model.apply_factors(rows,conditions,factors)[past])
    for r in rows[~past].itertuples():
        game=schedule.get(r.game_id)
        if not game or not game['score']:continue
        side='home' if game['home']==r.team else 'away'
        level=r.expected*factors.get('home',{}).get(side,1)
        if rule and r.games_before>=3 and r.season_type=='REG':
            level*=defense_model.multiplier(signals,stat,r.position,r.opponent_team,rule,r.week)
        projection=round(level,2) if td else round(model.projection(level,r.position,table),1)
        player=game['box'].setdefault(r.player_id,dict(team=r.team,pos=r.position,stats={}))
        player['stats'][stat]=[projection,r.actual]
