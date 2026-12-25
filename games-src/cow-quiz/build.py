"""Fill page-template.html with the title and portraits, and write public/games/cow-quiz/index.html."""
import base64,json
from pathlib import Path
here=Path(__file__).resolve().parent;out=here.parents[1]/'public/games/cow-quiz/index.html'
s=(here/'page-template.html').read_text();e=lambda f:base64.b64encode((here/f).read_bytes()).decode()
F={k:'data:image/png;base64,'+e(f'portraits/{k}.png') for k in 'angus hereford highland holstein jersey longhorn belted brahman'.split()}
s=s.replace('@TTL@',e('ttl.png')).replace('@FACES@',json.dumps(F).replace('", "','",\n "'))
out.write_text(s);print(len(s))
