#!/usr/bin/env python3
"""Makes the Google Drive copies of the visuals checklists: each live page as it is, with its data,
pictures and progress inside one HTML file (or a few, when one would be too big to upload).

  python3 scripts/checklists/build.py <pages> <out> "<date>" [monsters armor weapons materials icons environment]

<pages>/<list>/ holds every file of the live page under its own path (index.html, *.json, img/...), and
progress/<collection>.txt holds that page's progress, one JSON document a line, as db_list saves it.
Needs Pillow. Then run pdf.mjs on <out>: it tests every page and makes its PDF."""
import base64,html,io,json,os,sys
from multiprocessing import Pool
from PIL import Image

LIMIT=6_600_000  # the Drive connector refuses files over about 7 MB
LISTS={
 'monsters':('Monster visuals checklist','https://claude.ai/artifact/MQQ1y52h2bHY4SBLhNAoG8',['monsters'],1),
 'armor':('Armor visuals checklist','https://claude.ai/artifact/M5q6LPzoASvxM42GwAkmq2',['armor'],2),
 'weapons':('Weapon and tool visuals checklist','https://claude.ai/artifact/TAzX1QNBXjJ6bERSdAgZdW',['weapons'],1),
 'materials':('Material visuals checklist','https://claude.ai/artifact/B7ovMbwhUXG4BZfspjfRHT',['materials'],1),
 'icons':('Icon visuals checklist','https://claude.ai/artifact/9WsJWrDxim74exbpTthn8Q',['icons'],1),
 'environment':('Environment and terrain visuals checklist','https://claude.ai/artifact/XbpHtefptQbUKfCj71ijib',['environment','dens'],4),
}
SHIM=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'saved-page.html'),encoding='utf8').read()
js=lambda o:json.dumps(o,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
b64=lambda b:base64.b64encode(b).decode()

def one(s,a,b):
    if s.count(a)!=1: raise SystemExit(f'The page changed: {s.count(a)} of {a!r}')
    return s.replace(a,b)
def shrink(a):
    b,q=a;im=Image.open(io.BytesIO(b));im=im if im.mode=='RGB' else im.convert('RGBA');o=io.BytesIO()
    im.save(o,'WEBP',quality=q,method=6,alpha_quality=60);return min(o.getvalue(),b,key=len)
def files(root):
    for r,_,fs in os.walk(root):
        for f in fs:
            p=os.path.join(r,f);yield os.path.relpath(p,root).replace(os.sep,'/'),p

def write(pool,out,name,page,data,imgs,db,lead,url,date):
    """Same picture sizes as the live page, at the best quality that fits."""
    rows=[r for o in data.values() if isinstance(o,list) for r in o if 'raw' in r]
    src=[r['raw'] for r in rows]+list(imgs.values())
    for q in (None,75,65,58,52,46,42,38):
        new=src if q is None else pool.map(shrink,[(b,q) for b in src],chunksize=16)
        if sum(map(len,new))*4/3>LIMIT: continue
        it=iter(new)
        D={n:[{'id':r['id'],'webp':b64(next(it))} if 'raw' in r else r for r in o] if isinstance(o,list) else o for n,o in data.items()}
        D['pictures']={p:b64(next(it)) for p in imgs};D['progress']=db
        blocks=''.join(f'<script type="application/json" id="f:{p}">{js(o)}</script>\n' for p,o in D.items())
        i=page.index('<script>\n{');s=page[:i]+blocks+SHIM+page[i:]
        note=f'<p style="margin:0;padding:8px 16px;text-align:center;background:#000;color:#fff;font-size:15px">{lead}Saved copy from {html.escape(date)}. Progress is changed on the <a href="{url}" target="_blank" rel="noopener" style="color:#fff">live checklist</a>.</p>'
        s=one(s,'<body>','<body>\n'+note).encode()
        if len(s)<=LIMIT:
            open(os.path.join(out,name+'.html'),'wb').write(s)
            print(f'{name}: {len(s)/1e6:.2f} MB, {len(src)} pictures, quality {q or "original"}');return
    raise SystemExit(name+' is too big: give its list more parts in LISTS')

def split(pool,out,title,page,data,imgs,db,url,date,cards,parts):
    """One page for each part: whole sections of the list, about as many bytes of pictures in each."""
    size={};places={};card=lambda p:p.rsplit('/',1)[-1][:-5]
    for p,o in data.items():
        if p.startswith(('before','after')):
            for r in o: size[r['id']]=size.get(r['id'],0)+len(r['raw'])
    for p,b in imgs.items(): size[card(p)]=size.get(card(p),0)+len(b)
    for m in data[cards]: places.setdefault(m['place'],[]).append(m['id'])
    cut=[[] for _ in range(parts)];done=0;total=sum(size.values())
    for g,ids in places.items():
        z=sum(size.get(i,0) for i in ids);cut[min(parts-1,int((done+z/2)/total*parts))].append(g);done+=z
    for t,gs in enumerate(cut,1):
        ids={i for g in gs for i in places[g]};name=f'{title}, part {t} of {parts}'
        d={p:[r for r in o if r['id'] in ids] for p,o in data.items() if p!='batches.json'};d={p:o for p,o in d.items() if o}
        if 'batches.json' in data: d['batches.json']=[{**b,'cards':{i:c for i,c in b['cards'].items() if i in ids}} for b in data['batches.json']]
        pg=one(one(page,f'<h1>{title}</h1>',f'<h1>{name}</h1>'),f'<title>{title}',f'<title>{name}')
        write(pool,out,name,pg,d,{p:b for p,b in imgs.items() if card(p) in ids},db,f'{html.escape(gs[0])} to {html.escape(gs[-1])}. ',url,date)

def main(pages,out,date,*only):
    os.makedirs(out,exist_ok=True)
    with Pool() as pool:
        for k,(title,url,cols,parts) in LISTS.items():
            if only and k not in only: continue
            root=os.path.join(pages,k);data={};imgs={};db={c:[] for c in cols}
            page=open(os.path.join(root,'index.html'),encoding='utf8').read()
            for p,f in sorted(files(root)):
                if p.startswith('progress/'):
                    for l in open(f,encoding='utf8'):
                        if l.startswith('{'):
                            d=json.loads(l)
                            if 'id' in d and 'data' in d: db[p[9:-4]].append({'id':d['id'],'data':d['data']})
                elif p.endswith('.json'):
                    o=json.load(open(f,encoding='utf8'))
                    data[p]=[{'id':r['id'],'raw':base64.b64decode(r['webp'])} for r in o] if p.startswith(('before','after')) else o
                elif p.startswith('img/'): imgs[p]=open(f,'rb').read()
            page=one(page,'shot.get(id)||`img/${encodeURIComponent(id)}.webp`','shot.get(id)||PIC(`img/${id}.webp`)')
            page=one(page,"'You can look but not change this list. Ask its owner for Contributor access.'","'This is a saved copy, so nothing was changed. Change the progress on the live checklist.'")
            page=one(page,'`img/after/${encodeURIComponent(id)}.webp`','PIC(`img/after/${id}.webp`)')
            if k!='environment':
                if parts==1: write(pool,out,title,page,data,imgs,db,'',url,date)
                else: split(pool,out,title,page,data,imgs,db,url,date,k+'.json',parts)
                continue
            # The small pictures at the top come from the cards themselves, not from the sheet wall.webp.
            page=one(page,'background:url(wall.webp) 0 0/3500% auto;','');page=one(page,'min-height:420px','min-height:0')
            page=one(page,'make(m.id,i)','make(m.id,m.at)');page=one(page,'for(const m of list)paint(m.id);','for(const m of list){paint(m.id);fetchAfter(m.ap)}')
            a=page.index('){w.ti.style.cssText');b=page.rindex('if(',0,a);page=page[:b]+'if(src'+page[a:]
            for i,m in enumerate(data['environment.json']): m['at']=i
            split(pool,out,title,page,data,imgs,db,url,date,'environment.json',parts)
if __name__=='__main__':
    if len(sys.argv)<4: raise SystemExit(__doc__)
    main(*sys.argv[1:])
