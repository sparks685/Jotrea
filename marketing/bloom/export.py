from pathlib import Path
from subprocess import check_call
from zipfile import ZipFile
import struct
from argparse import ArgumentParser
from shutil import copyfile

parser = ArgumentParser()
parser.add_argument("--compare", action="store_true", help="Render both openings separately from the listing exports")
compare = parser.parse_args().compare
root=Path('generated-artifacts/store')
slides=[('Bloom','Daily check-ins','with Joti','JOTREA   /   GLP-1 TRACKER','#B9E7DB'),('Doses','See your next','tracked dose','JOTREA   /   DOSE LOG','#F9D6AE'),('Garden','Grow a garden','with daily check-ins','JOTREA   /   BLOOM','#BDE3F6'),('Weight','See your weight','over time','JOTREA   /   WEIGHT','#D8D4F8'),('Notes','Keep questions','for your next visit','JOTREA PLUS   /   PAID SUBSCRIPTION','#FFDECC'),('Summary','Share a summary','with your provider','JOTREA PLUS   /   PAID SUBSCRIPTION','#C6E8CF')]
def mag(*args):check_call(['magick',*map(str,args)])
font='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
destination = root / 'comparison' if compare else root
variants = [('A-Joti', range(len(slides)))]
if compare:
 variants.append(('B-Tracker', [1, 0, 2, 3, 4, 5]))
rows=[]
for platform,w,h in [('iPhone',1320,2868),('iPad',2064,2752),('Google-Play',1080,1920)]:
 pad=platform=='iPad';play=platform=='Google-Play'
 for variant,order in variants:
  folder = destination / variant if compare else root
  folder.mkdir(parents=True, exist_ok=True)
  files=[]
  # Source index controls crop, typography and footer, never the display position.
  for position,i in enumerate(order, 1):
   name,a,b,tag,color=slides[i]
   out=folder/f'{platform}-{position:02}-{name}.png';files.append(out)
   if variant=='B-Tracker':
    if name!='Doses':
     copyfile(destination/'A-Joti'/f'{platform}-{i+1:02}-{name}.png',out)
     continue
    a,b='Track your','GLP-1 doses'
   sw=570 if pad else 648; sh=([826,713,707,810,702,701] if pad else [1236,897,1086,1080,1080,952])[i]
   x=i%3*(768 if pad else 648)+(99 if pad else 0);y=i//3*(1024 if pad else 1236)
   scale=min(w*.93/sw,h*(.798 if play else .772)/sh);tw=int(sw*scale);th=int(sh*scale);top=int(h*(.185 if play else .206)+(h*(.798 if play else .772)-th)/2)
   if i in (1,5) and not pad:top=int(h*(.22 if play else .26))
   size=int(min(w*(.074 if len(b)<17 else .068),h*.061)); label=int(w*(.032 if i>=4 else .038));ink='#191C3B'
   cmd=['-size',f'{w}x{h}',f'gradient:{color}-#FFF7E4','-gravity','North','-fill',ink,'-font',font,'-pointsize',label,'-annotate',f'+0+{int(h*.027)}',tag,'-pointsize',size,'-kerning',-size*.04]
   for j,line in enumerate([a,b]):cmd+=['-annotate',f'+0+{int(h*(.061 if play else .067)+size*j*1.1)}',line]
   cmd+=['-gravity','NorthWest','-fill','#ffffff','-draw',f'roundrectangle {(w-tw)//2-10},{top-10} {(w+tw)//2+9},{top+th+9} 50,50','(',root/('tablet.jpg' if pad else 'phone.jpg'),'-crop',f'{sw}x{sh}+{x}+{y}','+repage','-resize',f'{tw}x{th}!','-unsharp','0x1+0.6+0','(','-size',f'{tw}x{th}','xc:black','-fill','white','-draw',f'roundrectangle 0,0 {tw-1},{th-1} 40,40',')','-alpha','off','-compose','CopyOpacity','-composite',')','-gravity','north','-geometry',f'+0+{top}','-compose','over','-composite']
   if top+th<h*.92:cmd+=['-gravity','South','-fill',ink,'-kerning','0','-pointsize',int(w*.038),'-annotate',f'+0+{(h-top-th)//2-int(w*.022)}','Based on the schedule you enter' if i==1 else 'Bring your records to your visit']
   mag(*cmd,'-strip','-depth','8','PNG24:'+str(out));assert struct.unpack('>IIBB',out.read_bytes()[16:26])==(w,h,8,2)
  if not compare:
   with ZipFile(root/f'Jotrea-{platform}.zip','w') as z:
    for f in files:z.write(f,f.name)
  rows.append(folder/(platform+'.jpg'))
  heading=f'{platform}    /    {w} x {h}'
  if compare:
   heading += '     |     ' + ('A   Joti first' if variant=='A-Joti' else 'B   Tracker first')
  geometry = '360x480+6+6' if pad else ('360x640+6+6' if compare and play else '360x790+6+6')
  mag('montage',*files,'-tile','6x1','-geometry',geometry,'-background','#fffdf7',rows[-1])
  mag(rows[-1],'-gravity','north','-background','white','-splice','0x66','-font',font,'-pointsize','36','-fill',ink,'-annotate','+0+10',heading,rows[-1])
if compare:
 preview=Path('marketing/bloom/Comparison.jpg')
 mag(*rows,'-append','-resize','1560x','-quality','89',preview)
 with ZipFile(destination/'Jotrea-Comparison.zip','w') as z:
  z.write(preview,preview.name)
  z.write(preview.with_name('Experiment.md'),'Experiment.md')
  for variant,order in variants:
   for platform in ['iPhone','iPad','Google-Play']:
    for position,i in enumerate(order,1):
     path=Path(variant)/f'{platform}-{position:02}-{slides[i][0]}.png'
     z.write(destination/path,str(path))
 raise SystemExit
mag(*rows,'-append','-quality','94',root/'Preview.jpg');mag(root/'Preview.jpg','-resize','1380x','/tmp/check.jpg')
from re import split
with ZipFile(root/'Jotrea-Listings.zip','w') as z:
 counts=[]
 for store,path,limits in [('Apple','marketing/app-store-description.md',[30,30,170,4000]),('Google','marketing/google-play/listing.md',[30,80,4000])]:
  fields=split(r'^## ',Path(path).read_text(),flags=8)[1:];assert len(fields)==len(limits)
  for field,limit in zip(fields,limits):
   title,text=field.strip().split('\n',1);assert 0<len(text)<=limit
   counts.append(f'{store} {title}: {len(text)}/{limit}');z.writestr(f'{store}/{title}.txt',text)
 print(*counts,sep='\n');z.writestr('Review.txt',Path('marketing/bloom/README.md').read_text().split('## Regeneration')[0]+'\n'.join(counts));z.write(root/'Preview.jpg','Preview.jpg')
