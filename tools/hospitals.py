"""Rebuild with python3 tools/hospitals.py path/to/installationscsv.csv. See docs/hospitals.md."""
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys

# Reviewed physical installations. Optional building lead and common names.
review = """
12475976|Hôpital du Sacré-Cœur de Montréal|L109|Sacré-Coeur
12934659|Hôpital Maisonneuve-Rosemont|L1771|HMR
15103666|Institut universitaire de gériatrie de Montréal|L337|IUGM
51218097|Hôpital de Verdun|L2093
51219228|Hôtel-Dieu de Montréal|L753
51222800|CHU Sainte-Justine|L281|Sainte Justine
51223246|Hôpital Grace Dart
51223279|Hôpital de Montréal pour enfants||Montreal Children's Hospital|MCH
51223287|Hôpital neurologique de Montréal|L2631|The Neuro|Montreal Neurological Hospital
51223295|Hôpital Royal Victoria|L293|Royal Victoria Hospital|RVH
51224392|Hôpital de LaSalle|L623
51228278|Hôpital général du Lakeshore||Lakeshore General Hospital
51228310|Hôpital de Lachine|L514|Lachine Hospital
51228401|Hôpital Richardson|L332|Richardson Hospital
51228492|Hôpital Fleury|L110
51228500|Hôpital Jean-Talon|L3129
51232007|Hôpital et centre de réadaptation IRGLM – Charles W. Lindsay||Gingras Lindsay
51232015|Hôpital et centre de réadaptation IRGLM – Gustave Gingras||Gingras Lindsay
51233013|Hôpital général juif|L331|Jewish General Hospital|JGH
51233070|CHU Sainte-Justine – Decelles
51234235|Hôpital Catherine-Booth|L330|Catherine Booth Hospital
51234938|Centre multiservices de Rivière-des-Prairies|L1616|Hôpital Rivière-des-Prairies
51235190|Hôpital Douglas|L2094|Douglas Hospital|Institut Douglas
51235307|Institut universitaire en santé mentale de Montréal|L1141|IUSMM|Louis-H Lafontaine
51235406|CUSM – Site Glen||MUHC Glen site
51235703|Hôpital Shriners pour enfants du Canada|L3454|Shriners Hospitals for Children
51235919|Hôpital Santa Cabrini|L1772
51236297|CHUM – Centre hospitalier de l’Université de Montréal|L2444
51236313|Hôpital Notre-Dame|L2445
51248045|Hôpital Marie-Clarac
51248086|Centre métropolitain de chirurgie plastique||GRS Montréal
51248128|Hôpital Villa Medica
51248201|Institut de cardiologie de Montréal|L1773|Montreal Heart Institute|ICM
51248219|Hôpital général de Montréal|L2630|Montreal General Hospital|MGH
51248227|Institut national de psychiatrie légale Philippe-Pinel|L1617
51248243|Centre hospitalier de St. Mary|L269|St Mary's Hospital Center
51248250|Pavillon de l’Hôpital général juif – Côte-Sainte-Catherine
51248276|Hôpital Mont Sinaï||Mount Sinai Hospital
51248284|Centre hospitalier gériatrique Maimonides
51248292|Hôpital chinois de Montréal|L2629|Montreal Chinese Hospital
51521425|Hôpital Sainte-Anne||Ste Anne's Hospital
51848752|Hôpital en santé mentale Albert-Prévost
"""

path = Path(sys.argv[1])
if hashlib.sha256(path.read_bytes()).hexdigest() != '8cefa4b717ccfde7df0192d8985c4b7e7330b4935e137a5681eb696be58a3e60':
    raise ValueError('M02 changed. Review installations, names, missions and access before refreshing.')
with path.open(encoding='utf-8-sig') as f:
    region = {r['INSTAL_COD']: r for r in csv.DictReader(f) if r['RSS_CODE'] == '06'}

rows = []
for line in review.strip().splitlines():
    code, name, *extra = line.split('|')
    r = region[code]
    missions = [m for m in ['CHPSY','CHSGS','CHSLD','CLSC'] if r[m] == 'Oui']
    rows.append(dict(code=code, name=name, lead=next(iter(extra), ''), aliases=extra[1:],
                     address=r['ADRESSE'].strip(), area=r['MUN_NOM'], missions=missions,
                     lat=float(r['LATITUDE']), lon=float(r['LONGITUDE'])))
# Same local metre projection as the BIXI feed. Round to metres, not door precision.
subprocess.run(['node', '--input-type=module', '-e', """
import { readFileSync, writeFileSync } from 'node:fs';
import { project } from './src/city/bixi-feed.js';
const rows = JSON.parse(readFileSync(0)).map(({lat,lon,...row})=>{
  const {x,z} = project(lat,lon);
  return JSON.stringify({...row,x:Math.round(x),z:Math.round(z)});
});
writeFileSync('src/city/hospitals.json','[\\n'+rows.join(',\\n')+'\\n]\\n');
"""], input=json.dumps(rows), text=True, check=True)
print(len(rows), 'of', len(region), 'Montréal installations')
