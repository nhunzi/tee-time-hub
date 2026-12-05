import json,re,sys
seed={c['name']:c for c in json.load(open('courses.json'))}
full=json.load(open(sys.argv[1]))['courses']
# seed overrides: (substring in full name, seed name)
OV=[('Encanto Golf Course','Encanto 18'),('Encanto 9','Encanto Short 9'),('Palo Verde','Palo Verde'),('Aguila Golf Course','Aguila 18'),('Aguila 9','Aguila 9'),('Cave Creek Golf','Cave Creek Golf Course'),('Papago','Papago Golf Club'),('Grand Canyon','Grand Canyon University GC'),('Stadium','TPC Scottsdale Stadium'),('Champions','TPC Scottsdale Champions'),('Monument','Troon North'),('Pinnacle','Troon North'),('Talking Stick','Talking Stick'),('Ken McDonald','Ken McDonald'),('Rolling Hills','Rolling Hills (Tempe)'),('Dobson','Dobson Ranch'),('Wigwam','The Wigwam'),('Grayhawk','Grayhawk'),('We-Ko-Pa','We-Ko-Pa')]
TIER={'Value':2.75,'Mid':3.25,'Premium':4.25}
out=[];slug=lambda s:re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
for f in full:
    if f['access']=='Private':continue
    m=re.findall(r'\d+',f['peak_price_est'] or '')
    lo,hi=(int(m[0]),int(m[-1])) if m else (None,None)
    h=f['holes'];holes=9 if h.startswith('9') else 18
    c={'id':slug(f['course']),'name':f['course'],'city':f['city'],'lat':f['lat'],'lon':f['lng'],'holes':holes,'holesTxt':h,
       'type':f['access']+(' · executive' if 'exec' in h else ' · par 3' if 'par 3' in h else ''),
       'quality':TIER.get(f['quality_tier_guess'],3),'priceLo':lo,'priceHi':hi,'price':round((lo+hi)/2) if lo else 75,
       'priceTxt':f"${lo}–{hi}" if lo else 'Price unknown','system':None if f['booking_system'].startswith('Unknown') else f['booking_system'],
       'gnFacility':f['golfnow_facility_id'],'book':f['booking_url'] or None,'fallback':f['link_fallback'],'conf':f['confidence'],'notes':f['notes']}
    for sub,sn in OV:
        if sub.lower() in f['course'].lower() and sn in seed:
            s=seed[sn];c['quality']=s['quality']
            if s.get('priceSrc'):
                c.update(price=s['price'],twilight=s.get('twilight'),cart=s.get('cart'),priceSrc=s['priceSrc'],priceTxt=f"${s['price']}")
            if s.get('book') and s.get('bookVerified') and not c['book']:c['book']=s['book']
            if s.get('gnFacility') and not c['gnFacility']:c['gnFacility']=s['gnFacility']
            break
    if not c['book'] and c['gnFacility']:c['book']=f"https://www.golfnow.com/tee-times/facility/{c['gnFacility']}/search"
    out.append(c)
t=open('template.html').read()
t=t.replace('/*COURSES*/[]',json.dumps(out,separators=(',',':'))).replace('/*WX*/{}',json.dumps(json.load(open('wx.json')),separators=(',',':')))
open('../index.html','w').write(t)
print(len(out),'courses', sum(1 for c in out if c['book']),'with booking links')
