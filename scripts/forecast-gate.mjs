// Offline release validator. A number >= .80 is not proof of 80% reliability.
const Z95=1.959963984540054;
export const FORECAST_TARGETS=Object.freeze([
 'corners35_ht_ge1','corners35_ht_ge2','goal35_ht_ge1','corners85_ft_ge1','corners85_ft_ge2','goal85_ft_ge1','goals_ht00_2h_ge2'
]);
export function wilsonLower(hits,n){
 if(!Number.isInteger(hits)||!Number.isInteger(n)||n<1||hits<0||hits>n)return null;
 const p=hits/n,z=Z95,z2=z*z;return Math.max(0,(p+z2/(2*n)-z*Math.sqrt(p*(1-p)/n+z2/(4*n*n)))/(1+z2/n));
}
export function forecastDecision(e){
 const reasons=[];
 if(!FORECAST_TARGETS.includes(e?.target)||!e.engineId||!e.engineVersion||!e.datasetVersion)reasons.push('IDENTIDADE_INCOMPLETA');
 if(e?.evaluation!=='forward_live'||e?.unseen!==true||e?.rightsApproved!==true)reasons.push('EXIGE_VALIDAÇÃO_AO_VIVO_FORA_DA_AMOSTRA_E_DIREITOS');
 if(e?.calibrationSeparate!==true||e?.windowMatch!==true||e?.clockVerified!==true)reasons.push('CALIBRAÇÃO_OU_JANELA_NÃO_VERIFICADA');
 if(!Number.isFinite(e?.brier)||!Number.isFinite(e?.baselineBrier)||e.brier<0||e.baselineBrier>1||e.brier>=e.baselineBrier)reasons.push('NÃO_SUPEROU_FREQUÊNCIA_BASE');
 const lower=wilsonLower(e?.hits,e?.shown);
 if(!Number.isInteger(e?.eligible)||!Number.isInteger(e?.shown)||e.shown>e.eligible||e.shown<50||!Number.isInteger(e?.leagueCount)||e.leagueCount<2)reasons.push('AMOSTRA_OU_DIVERSIDADE_INSUFICIENTE');
 if(e?.threshold!==0.8||lower==null||lower<0.8)reasons.push('LIMITE_INFERIOR_ABAIXO_DE_80');
 return {approved:reasons.length===0,reasons,wilsonLower95:lower,coverage:Number.isInteger(e?.eligible)&&e.eligible>0&&Number.isInteger(e.shown)&&e.shown>=0&&e.shown<=e.eligible?e.shown/e.eligible:null};
}
