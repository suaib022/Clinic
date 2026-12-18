import {describe,it,expect} from 'vitest';
import {roleForPath,isClinicalPath,isDashboardPath} from '@/lib/dashboardRole';

describe('Clinical staff routes',()=>{
  it.each(['/admin/wards','/admin/wards/admit','/admin/emergency','/admin/wards/discharges','/admin/wards/discharges/ff0f5679-038c-4dc6-a7b4-875308cf3e72'])('shares %s without forcing the admin sidebar',path=>{
    expect(isClinicalPath(path)).toBe(true);
    expect(isDashboardPath(path)).toBe(true);
    expect(roleForPath(path)).toBeNull();
  });
  it.each(['/admin','/admin/users','/admin/wards/settings','/admin/wards2','/admin/emergency/manage','/admin/billing'])('keeps %s admin-only',path=>{
    expect(isClinicalPath(path)).toBe(false);
  });
});
