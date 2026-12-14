// Explicit, auditable cross-provider identities; name similarity alone is never authorization.
const verified=[
 {key:'chivas-cruz-azul-20261213',kickoff:'2026-12-14T02:07:00Z',home:'Chivas de Guadalajara',away:'Cruz Azul',
  source:'Liga MX final de volta, ESPN e 365Scores',
  entries:[['espn','401938872','09856e35-0ab0-438e-a57a-5e00480443c3','Guadalajara','Cruz Azul'],['365scores','4907619','05f0f14e-75a8-45bc-84e2-ddb3e080fff8','Chivas de Guadalajara','Cruz Azul']]},
 {key:'karpaty-kryvbas-20261214',kickoff:'2026-12-14T16:00:00Z',home:'Karpaty Lviv',away:'Kryvbas',
  source:'UPL 16ª rodada, BBC e 365Scores',
  entries:[['bbc','cq62p181z5gjt','e8958e03-fa95-496e-9873-31a3e5869bdf','Karpaty Lviv','Kryvbas KR'],['365scores','4748631','b50b094d-c341-410a-8da5-97614cc00048','Karpaty Lviv','Kryvbas']]},
 {key:'lokomotiva-dinamo-20261214',kickoff:'2026-12-14T17:00:00Z',home:'Lokomotiva Zagreb',away:'Dinamo Zagreb',
  source:'HNL 17ª rodada, BBC e 365Scores',
  entries:[['bbc','c9n705l5m3e5t','b36ff014-005a-4e22-921e-63ca0d502948','Lokomotiva','Dinamo Zagreb'],['365scores','4732273','736c0114-a128-4f7f-89aa-b54ae82ec5b6','NK Lokomotiva Zagreb','Dinamo Zagreb']]}
];
const norm=s=>typeof s==='string'?s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim():'';
const stamp=s=>typeof s==='string'&&/(?:Z|[+-]\d{2}:\d{2})$/i.test(s)?Date.parse(s):NaN;
const ids=r=>Object.entries(r.query?.providerMatchIds??{});
const phaseRank=Object.freeze({UNKNOWN:0,LIVE:0,'1H':1,HT:2,'2H':3,ET:4,P:5,FT:6});
function bucket(r){
 if(!r.query||ids(r).length!==1)return null;
 const at=stamp(r.query.kickoff);
 if(!Number.isFinite(at))return null;
 const [source,nativeId]=ids(r)[0];
 const v=verified.find(v=>stamp(v.kickoff)===at&&v.entries.some(([s,n,id,h,a])=>
  s===source&&n===nativeId&&id===r.fixtureId&&norm(h)===norm(r.home)&&norm(a)===norm(r.away)));
 if(v)return {key:'verified:'+v.key,v};
 const terms=[norm(r.home),norm(r.away),norm(r.competition)];
 if(!terms.every(Boolean))return null;
 return {key:'exact:'+JSON.stringify([at,...terms])};
}
export function groupLiveFixtures(fixtures){
 const groups=new Map();
 for(const r of fixtures){
  const match=bucket(r);if(!match)continue;
  const group=groups.get(match.key)??{...match,rows:[]};group.rows.push(r);groups.set(match.key,group);
 }
 const replacements=new Map();
 for(const {key,v,rows} of groups.values()){
  // Never guess which is right when more than two records or a repeated provider appears.
  if(rows.length>2||new Set(rows.flatMap(r=>ids(r).map(([p])=>p))).size!==rows.length||new Set(rows.map(r=>norm(r.competition)).filter(Boolean)).size>1)continue;
  const ranked=[...rows].sort((a,b)=>(phaseRank[b.phase]??0)-(phaseRank[a.phase]??0)||(b.minute??-1)-(a.minute??-1)||a.fixtureId.localeCompare(b.fixtureId));
  const lead=ranked[0], scores=rows.filter(r=>Number.isInteger(r.home_score)&&Number.isInteger(r.away_score));
  const scoreConflict=scores.length>1&&scores.some(r=>r.home_score!==scores[0].home_score||r.away_score!==scores[0].away_score);
  const scored=scores.find(r=>r===lead)??scores[0];
  const group={...lead,match_key:'cloud-link:'+key,home:v?.home??lead.home,away:v?.away??lead.away,
   home_score:scoreConflict?null:scored?.home_score??null,away_score:scoreConflict?null:scored?.away_score??null,
   scoreConflict,provisional:!scoreConflict&&(scores.length<2?Boolean(scored?.provisional):scores.some(r=>r.provisional)),
   fixtureIds:rows.map(r=>r.fixtureId),clockSource:rows.length>1?ids(lead)[0][0]:null,
   sourceCount:rows.length,linkedIdentity:rows.length>1?(v?.source??'Times, competição e horário idênticos'):null,
   scoreReadings:rows.length>1?ranked.map(r=>({source:ids(r)[0][0],minute:r.minute,home:r.home_score,away:r.away_score})):null};
  // Only observed rows are requested; don't turn linked IDs into a different upstream fixture.
  if(rows.length>1)group.detailLinks=ranked.map(r=>({fixtureId:r.fixtureId,query:r.query}));
  for(const r of rows)replacements.set(r,r===rows[0]?group:null);
 }
 return fixtures.flatMap(r=>!replacements.has(r)?[r]:replacements.get(r)?[replacements.get(r)]:[]);
}
