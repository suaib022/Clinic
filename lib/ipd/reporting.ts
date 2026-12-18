export function monthRange(month:string){
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) return null;
  const [y,m]=month.split('-').map(Number);
  const next=new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
  return {from:month+'-01T00:00:00+06:00',until:next+'-01T00:00:00+06:00'};
}

export function encounter(row:{id:string;admitted_at:string;discharged_at:string|null}){
  return {
    resourceType:'Encounter',id:row.id,status:row.discharged_at?'finished':'in-progress',
    class:{system:'http://terminology.hl7.org/CodeSystem/v3-ActCode',code:'IMP'},
    period:{start:new Date(row.admitted_at).toISOString(),
      ...(row.discharged_at?{end:new Date(row.discharged_at).toISOString()}:{})},
  };
}

export type Counts={admissions:number;discharges:number;emergency:number};
export function dhisPayload(month:string,counts:Counts,config:Record<string,string|undefined>){
  const orgUnit=config.DHIS2_ORG_UNIT;
  const uids=[config.DHIS2_ADMISSIONS,config.DHIS2_DISCHARGES,config.DHIS2_ER_ARRIVALS];
  const valid=(s?:string)=>!!s&&/^[a-zA-Z][a-zA-Z0-9]{10}$/.test(s);
  if (!monthRange(month)||!valid(orgUnit)||!uids.every(valid)||new Set(uids).size!==3) return null;
  const values=[counts.admissions,counts.discharges,counts.emergency];
  return {dataValues:uids.map((dataElement,i)=>({dataElement,orgUnit,period:month.replace('-',''),value:String(values[i])}))};
}
