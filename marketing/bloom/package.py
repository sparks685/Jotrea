"""Verify both exports and bundle the approved candidate for offline review."""
from pathlib import Path
from struct import unpack
from zipfile import ZipFile

root = Path('generated-artifacts/store')
docs = Path('marketing/bloom')
with ZipFile(root/'Jotrea-release-kit.zip','w') as kit, ZipFile(root/'comparison/Jotrea-Comparison.zip') as comparison:
    assert comparison.testzip() is None
    assert len([n for n in comparison.namelist() if n.endswith('.png')])==36
    for platform,size in [('iPhone',(1320,2868)),('iPad',(2064,2752)),('Google-Play',(1080,1920))]:
        with ZipFile(root/f'Jotrea-{platform}.zip') as z:
            assert z.testzip() is None and len(z.namelist())==6
            for index,name in enumerate(sorted(z.namelist()),1):
                assert name.startswith(f'{platform}-{index:02}-')
                a=z.read(name)
                assert a==comparison.read('A-Joti/'+name)
                other=name.replace('-01-Bloom','-02-Bloom').replace('-02-Doses','-01-Doses')
                b=comparison.read('B-Tracker/'+other)
                assert (a==b)==(index!=2)
                for arm,file,data in [('A-Joti',name,a),('B-Tracker',other,b)]:
                    assert unpack('>IIBB',data[16:26])==(*size,8,2)
                    kit.writestr(f'{arm}/{platform}/{file}',data)
    with ZipFile(root/'Jotrea-Listings.zip') as copy:
        assert copy.testzip() is None
        for name in copy.namelist():
            if name.endswith('.txt'):kit.writestr('Listings/'+name,copy.read(name))
    for name in ['Comparison.jpg','Experiment.md','Release.md','Scorecard.html']:kit.write(docs/name,name)
    kit.write('artifacts/jotrea/NATIVE-REVIEW.md','Native-review.md')
    kit.write('marketing/measurement/Jotrea-report.html','Returns.html')
with ZipFile(root/'Jotrea-release-kit.zip') as kit:
    assert kit.testzip() is None
    print('Verified 36 panels across two arms, three formats;',len(kit.namelist()),'files total')
