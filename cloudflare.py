"""Package only the public UI. Both feeds follow the scheduled Pages build."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

base = Path(__file__).resolve().parent
dist = base / 'dist'
feed = 'https://rmulleweit.github.io/nfl-stat-probabilities-live/snapshot.js'
with ZipFile(base/'nfl-stat-probabilities-live.zip', 'w', ZIP_DEFLATED) as archive:
    for path in dist.rglob('*'):
        if not path.is_file() or path.suffix not in ('.html','.js','.png','.css'):
            continue
        if path.name in ('snapshot.js','directory.js','fourth-and-forecast.html','Midnight.html'):
            continue
        data = path.read_bytes()
        if path.suffix == '.html':
            text = data.decode()
            if path.name == 'index.html':
                text = text.replace('data-source="snapshot.js"', f'data-source="{feed}"')
            else:
                text = text.replace('src=snapshot.js', f"""src="{feed}" referrerpolicy="no-referrer" onerror="document.body.textContent='Player data unavailable. Please reload in a few minutes.'" """)
            assert feed in text
            data = text.encode()
        archive.writestr(str(path.relative_to(dist)), data)
    print(len(archive.namelist()), 'public files')
