import React from 'react';

type P = Partial<Record<'full_name' | 'father_name' | 'gender' | 'dob' | 'mobile_no' | 'address' | 'city' | 'state' | 'country', string | null>>;

// Shared fields for register and edit. Validation runs again on the server.
export default function PatientFields({ values = {} }: { values?: P }) {
  const v = (k: keyof P) => values[k] ?? '';
  return (
    <div className="row g-3">
      <div className="col-md-6"><label htmlFor="full_name">Full name *</label><input id="full_name" name="full_name" required minLength={2} maxLength={100} defaultValue={v('full_name')} className="admin-select w-100" /></div>
      <div className="col-md-6"><label htmlFor="father_name">Father&apos;s name</label><input id="father_name" name="father_name" maxLength={100} defaultValue={v('father_name')} className="admin-select w-100" /></div>
      <div className="col-md-4">
        <label htmlFor="gender">Gender *</label>
        <select id="gender" name="gender" required defaultValue={v('gender').toLowerCase()} className="admin-select w-100">
          <option value="" disabled>Choose</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
        </select>
      </div>
      <div className="col-md-4"><label htmlFor="dob">Date of birth *</label><input id="dob" type="date" name="dob" required min="1900-01-01" max={new Date().toISOString().slice(0, 10)} defaultValue={v('dob')} className="admin-select w-100" /></div>
      <div className="col-md-4"><label htmlFor="mobile_no">Mobile *</label><input id="mobile_no" name="mobile_no" required placeholder="+8801712345678" defaultValue={v('mobile_no')} className="admin-select w-100" /></div>
      <div className="col-12"><label htmlFor="address">Address</label><input id="address" name="address" maxLength={200} defaultValue={v('address')} className="admin-select w-100" /></div>
      <div className="col-md-4"><label htmlFor="city">City</label><input id="city" name="city" maxLength={80} defaultValue={v('city')} className="admin-select w-100" /></div>
      <div className="col-md-4"><label htmlFor="state">State / division</label><input id="state" name="state" maxLength={80} defaultValue={v('state')} className="admin-select w-100" /></div>
      <div className="col-md-4"><label htmlFor="country">Country</label><input id="country" name="country" maxLength={80} defaultValue={v('country')} className="admin-select w-100" /></div>
    </div>
  );
}
