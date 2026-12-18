import {describe,it,expect} from 'vitest';
import {encounter,monthRange,dhisPayload} from '@/lib/ipd/reporting';

describe('Inpatient reporting',()=>{
  it('uses Dhaka boundaries across a year rollover',()=>{
    expect(monthRange('2026-12')).toEqual({from:'2026-12-01T00:00:00+06:00',until:'2027-01-01T00:00:00+06:00'});
    expect(monthRange('2026-13')).toBeNull();
  });
  it('omits identifying fields from the encounter and represents open periods',()=>{
    const a={id:'demo',patient_name:'private',admitted_at:'2026-12-01T01:00:00+06:00',discharged_at:null};
    expect(encounter(a).period).toEqual({start:'2026-11-30T19:00:00.000Z'});
    expect(JSON.stringify(encounter(a))).not.toContain('private');
    expect(encounter({...a,discharged_at:a.admitted_at}).status).toBe('finished');
  });
  it('requires three distinct mappings and preserves zero counts',()=>{
    const counts={admissions:0,discharges:2,emergency:3};
    const config={DHIS2_ORG_UNIT:'A1234567890',DHIS2_ADMISSIONS:'B1234567890',DHIS2_DISCHARGES:'C1234567890',DHIS2_ER_ARRIVALS:'D1234567890'};
    expect(dhisPayload('2026-12',counts,{})).toBeNull();
    expect(dhisPayload('2026-12',counts,{...config,DHIS2_ADMISSIONS:config.DHIS2_DISCHARGES})).toBeNull();
    expect(dhisPayload('2026-12',counts,config)?.dataValues[0]).toEqual({period:'202612',value:'0',orgUnit:config.DHIS2_ORG_UNIT,dataElement:config.DHIS2_ADMISSIONS});
  });
});
