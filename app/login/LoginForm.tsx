"use client";

import { ClinicLanguage, useBangla } from '@/components/ClinicLanguage';
import { useState } from "react";
import { useRouter } from "next/navigation";
import { homeFor } from "@/lib/auth/home";

type Role = 'patient' | 'doctor' | 'compounder' | 'technician' | 'admin';

const DEFAULT_CREDENTIALS: Record<Role, { identifier: string; pin: string }> = {
  compounder: {
    identifier: "compounder_DOC-532373@staff.clinic.local",
    pin: "123456"
  },
  doctor: {
    identifier: "doc-532373@staff.clinic.local",
    pin: "123456"
  },
  technician: {
    identifier: "lab_1@staff.clinic.local",
    pin: "123456"
  },
  admin: {
    identifier: "admin@gmail.com",
    pin: "123456"
  },
  patient: {
    identifier: "UHID61569802",
    pin: "123456"
  }
};

export default function LoginForm({ error: initialError, message }: { error?: string, message?: string }) {
  const bn = useBangla();
  const t = (en:string,bd:string) => bn ? bd : en;
  const [role, setRole] = useState<Role>("patient");
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  // Pre-filled demo logins only in local dev (NEXT_PUBLIC_DEV_QUICK_LOGIN=1); empty fields everywhere else.
  const quick = process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEV_QUICK_LOGIN === '1';
  // Public demo hospital only (NEXT_PUBLIC_DEMO_MODE=1): each role tab fills in that role's demo account.
  // On a real hospital's server nothing is ever filled in, so no default login is exposed.
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === '1';
  const demoCredentials: Partial<Record<Role, { identifier: string; pin: string }>> = {
    patient: { identifier: 'DEMO-0001', pin: 'Oushodh-Demo-Only!' },
    technician: { identifier: 'lab@demo.clinic.local', pin: 'Oushodh-Demo-Only!' },
    admin: { identifier: 'admin@demo.clinic.local', pin: 'Oushodh-Demo-Only!' },
    ...(process.env.NEXT_PUBLIC_DEMO_DOCTOR ? { doctor: { identifier: process.env.NEXT_PUBLIC_DEMO_DOCTOR, pin: 'Oushodh-Demo-Only!' } } : {}),
    ...(process.env.NEXT_PUBLIC_DEMO_COMPOUNDER ? { compounder: { identifier: process.env.NEXT_PUBLIC_DEMO_COMPOUNDER, pin: 'Oushodh-Demo-Only!' } } : {}),
  };

  const blank = { identifier: '', pin: '' };
  const [formData, setFormData] = useState<Record<Role, { identifier: string; pin: string }>>({
    patient: quick ? { ...DEFAULT_CREDENTIALS.patient } : demo ? demoCredentials.patient! : { ...blank },
    doctor: quick ? { ...DEFAULT_CREDENTIALS.doctor } : { ...blank },
    compounder: quick ? { ...DEFAULT_CREDENTIALS.compounder } : { ...blank },
    technician: quick ? { ...DEFAULT_CREDENTIALS.technician } : { ...blank },
    admin: quick ? { ...DEFAULT_CREDENTIALS.admin } : { ...blank }
  });

  const handleRoleChange = (newRole: Role) => {
    setRole(newRole);
    setError(undefined);
    const fill = quick ? DEFAULT_CREDENTIALS[newRole] : demo ? demoCredentials[newRole] : undefined;
    if (fill) setFormData(prev => ({ ...prev, [newRole]: { ...fill } }));
  };

  const handlePatientLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(undefined);
    setLoading(true);
    const identifier = formData.patient.identifier;
    const pin = formData.patient.pin;
    
    try {
      const res = await fetch('/api/patient/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, pin })
      });
      const data = await res.json();
      if (res.ok) {
          router.refresh();
          router.push('/patient/dashboard');
      } else {
          setError(data.error || 'Login failed');
          setLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
      setLoading(false);
    }
  };

  const handleStaffLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(undefined);
    setLoading(true);
    const identifier = formData[role].identifier;
    const pin = formData[role].pin;
    
    try {
      const res = await fetch('/api/doctor/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, pin, role })
      });
      const data = await res.json();
      if (res.ok) {
          router.refresh();
          const roleStr = data.user?.role;
          router.push(homeFor(roleStr));
      } else {
          setError(data.error || 'Login failed');
          setLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
      setLoading(false);
    }
  };

  return (
    <div className="booking-wrapper" style={{ padding: "40px", backgroundColor: "#fff", borderRadius: "10px", boxShadow: "0px 0px 20px rgba(11,63,57, 0.1)" }}>
      <div className="text-end mb-2"><ClinicLanguage /></div>
      <div className="booking-header text-center mb-4">
        <h2 style={{ fontSize: "24px", fontWeight: "600" }}>{t('Login to your Account','আপনার অ্যাকাউন্টে লগইন করুন')}</h2>
        <p className="text-muted small">{t('Select your role and enter credentials to login','আপনার ভূমিকা নির্বাচন করে লগইন করুন')}</p>
      </div>

      {demo && (
        <div style={{ background: "#ecfaf6", border: "1px solid #a9e7d7", color: "#0a675a", padding: "10px 12px", borderRadius: 10, marginBottom: 16, fontSize: 14 }}>
          {bn ? <><b>ডেমো হাসপাতাল।</b> পাঁচটি ভূমিকার যেকোনো একটি বেছে নিন। প্রতিদিন ভোর ৫টায় সিরিয়াল ও ওয়ার্ডের ডেমো তথ্য ফেরানো হয়। আসল রোগীর তথ্য দেবেন না।</> : <><b>Demo hospital.</b> Choose any of the five roles to fill in a demo login. The queue and wards reset at 5 am Dhaka time. Never enter real patient information.</>}
        </div>
      )}
      {error && (
        <div style={{ color: "#721c24", backgroundColor: "#f8d7da", padding: "10px", borderRadius: "5px", marginBottom: "20px" }}>
          {error}
        </div>
      )}
      {message && (
        <div style={{ color: "#155724", backgroundColor: "#d4edda", padding: "10px", borderRadius: "5px", marginBottom: "20px" }}>
          {message}
        </div>
      )}

      {/* Role Selection Tabs */}
      <ul className="nav nav-pills nav-fill mb-4" style={{ gap: "10px" }} suppressHydrationWarning>
        <li className="nav-item">
          <button 
            type="button"
            className={`nav-link ${role === 'patient' ? 'active' : ''}`} 
            style={{ borderRadius: "8px", fontWeight: "600", backgroundColor: role === 'patient' ? 'var(--accent-color)' : '#f8f9fa', color: role === 'patient' ? '#fff' : '#333' }}
            onClick={() => handleRoleChange('patient')}
          >
            {t('Patient','রোগী')}
          </button>
        </li>
        <li className="nav-item">
          <button 
            type="button"
            className={`nav-link ${role === 'doctor' ? 'active' : ''}`} 
            style={{ borderRadius: "8px", fontWeight: "600", backgroundColor: role === 'doctor' ? 'var(--accent-color)' : '#f8f9fa', color: role === 'doctor' ? '#fff' : '#333' }}
            onClick={() => handleRoleChange('doctor')}
          >
            {t('Doctor','চিকিৎসক')}
          </button>
        </li>
        <li className="nav-item">
          <button 
            type="button"
            className={`nav-link ${role === 'compounder' ? 'active' : ''}`} 
            style={{ borderRadius: "8px", fontWeight: "600", backgroundColor: role === 'compounder' ? 'var(--accent-color)' : '#f8f9fa', color: role === 'compounder' ? '#fff' : '#333' }}
            onClick={() => handleRoleChange('compounder')}
          >
            {t('Compounder','কম্পাউন্ডার')}
          </button>
        </li>
        <li className="nav-item">
          <button 
            type="button"
            className={`nav-link ${role === 'technician' ? 'active' : ''}`} 
            style={{ borderRadius: "8px", fontWeight: "600", backgroundColor: role === 'technician' ? 'var(--accent-color)' : '#f8f9fa', color: role === 'technician' ? '#fff' : '#333' }}
            onClick={() => handleRoleChange('technician')}
          >
            {t('Lab','ল্যাব')}
          </button>
        </li>
        <li className="nav-item">
          <button 
            type="button"
            className={`nav-link ${role === 'admin' ? 'active' : ''}`} 
            style={{ borderRadius: "8px", fontWeight: "600", backgroundColor: role === 'admin' ? 'var(--accent-color)' : '#f8f9fa', color: role === 'admin' ? '#fff' : '#333' }}
            onClick={() => handleRoleChange('admin')}
          >
            {t('Admin','প্রশাসক')}
          </button>
        </li>
      </ul>

      <div className="appointment-form">
        {/* Patient Form */}
        {role === 'patient' && (
          <form onSubmit={handlePatientLogin}>
            <div className="row gy-4">
              <div className="col-12">
                <label className="form-label" style={{ fontWeight: "600" }}>{t('Mobile Number or UHID','মোবাইল নম্বর বা ইউএইচআইডি')}</label>
                <input 
                  type="text" 
                  name="mobile" 
                  className="form-control" 
                  placeholder={t('Enter your mobile number or UHID','মোবাইল নম্বর বা ইউএইচআইডি দিন')}
                  value={formData.patient.identifier}
                  onChange={(e) => setFormData(prev => ({ ...prev, patient: { ...prev.patient, identifier: e.target.value } }))}
                  required 
                />
              </div>
              <div className="col-12">
                <label className="form-label" style={{ fontWeight: "600" }}>{t('PIN or Password','পিন বা পাসওয়ার্ড')}</label>
                <div className="position-relative">
                  <input 
                    type={showPassword ? "text" : "password"} 
                    name="pin" 
                    className="form-control pe-5" 
                    placeholder={t('Enter your PIN','পিন দিন')}
                    value={formData.patient.pin}
                    onChange={(e) => setFormData(prev => ({ ...prev, patient: { ...prev.patient, pin: e.target.value } }))}
                    required 
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="btn btn-link position-absolute end-0 top-50 translate-middle-y text-muted text-decoration-none pe-3"
                    style={{ zIndex: 5 }}
                    aria-label={showPassword ? t('Hide password','পাসওয়ার্ড লুকান') : t('Show password','পাসওয়ার্ড দেখুন')}
                  >
                    <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                  </button>
                </div>
              </div>
              
              <div className="col-12 mt-4">
                <button 
                  type="submit" 
                  disabled={loading}
                  className="btn-book" 
                  style={{ width: "100%", padding: "12px 20px", border: "none", borderRadius: "4px", background: "var(--accent-color)", color: "#fff", fontWeight: "600" }}
                >
                  {loading ? t('Logging in...','লগইন হচ্ছে…') : t('Login as Patient','রোগী হিসেবে লগইন করুন')}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Doctor Form */}
        {role === 'doctor' && (
          <form onSubmit={handleStaffLogin}>
            <input type="hidden" name="role" value="doctor" />
            <div className="row gy-4">
              <div className="col-12">
                <label className="form-label" style={{ fontWeight: "600" }}>{t('Doctor ID / Email','চিকিৎসকের আইডি / ইমেইল')}</label>
                <input 
                  type="text" 
                  name="identifier" 
                  className="form-control" 
                  placeholder={t('Enter your Doctor ID or Email','চিকিৎসকের আইডি বা ইমেইল দিন')}
                  value={formData.doctor.identifier}
                  onChange={(e) => setFormData(prev => ({ ...prev, doctor: { ...prev.doctor, identifier: e.target.value } }))}
                  required 
                />
              </div>
              <div className="col-12">
                <label className="form-label" style={{ fontWeight: "600" }}>{t('PIN / Password','পিন / পাসওয়ার্ড')}</label>
                <div className="position-relative">
                  <input 
                    type={showPassword ? "text" : "password"} 
                    name="pin" 
                    className="form-control pe-5" 
                    placeholder={t('Enter your PIN or Password','পিন বা পাসওয়ার্ড দিন')}
                    value={formData.doctor.pin}
                    onChange={(e) => setFormData(prev => ({ ...prev, doctor: { ...prev.doctor, pin: e.target.value } }))}
                    required 
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="btn btn-link position-absolute end-0 top-50 translate-middle-y text-muted text-decoration-none pe-3"
                    style={{ zIndex: 5 }}
                    aria-label={showPassword ? t('Hide password','পাসওয়ার্ড লুকান') : t('Show password','পাসওয়ার্ড দেখুন')}
                  >
                    <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                  </button>
                </div>
              </div>
              
              <div className="col-12 mt-4">
                <button 
                  type="submit" 
                  disabled={loading}
                  className="btn-book" 
                  style={{ width: "100%", padding: "12px 20px", border: "none", borderRadius: "4px", background: "var(--accent-color)", color: "#fff", fontWeight: "600" }}
                >
                  {loading ? t('Logging in...','লগইন হচ্ছে…') : t('Login as Doctor','চিকিৎসক হিসেবে লগইন করুন')}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Compounder Form */}
        {role === 'compounder' && (
          <form onSubmit={handleStaffLogin}>
            <input type="hidden" name="role" value="compounder" />
            <div className="row gy-4">
              <div className="col-12">
                <label className="form-label" style={{ fontWeight: "600" }}>{t('Compounder Email','কম্পাউন্ডারের ইমেইল')}</label>
                <input 
                  type="email" 
                  name="identifier" 
                  className="form-control" 
                  placeholder={t('Compounder Email Address','কম্পাউন্ডারের ইমেইল')}
                  value={formData.compounder.identifier}
                  onChange={(e) => setFormData(prev => ({ ...prev, compounder: { ...prev.compounder, identifier: e.target.value } }))}
                  required 
                />
              </div>
              <div className="col-12">
                <label className="form-label" style={{ fontWeight: "600" }}>{t('Password / PIN','পাসওয়ার্ড / পিন')}</label>
                <div className="position-relative">
                  <input 
                    type={showPassword ? "text" : "password"} 
                    name="pin" 
                    className="form-control pe-5" 
                    placeholder={t('Password','পাসওয়ার্ড')}
                    value={formData.compounder.pin}
                    onChange={(e) => setFormData(prev => ({ ...prev, compounder: { ...prev.compounder, pin: e.target.value } }))}
                    required 
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="btn btn-link position-absolute end-0 top-50 translate-middle-y text-muted text-decoration-none pe-3"
                    style={{ zIndex: 5 }}
                    aria-label={showPassword ? t('Hide password','পাসওয়ার্ড লুকান') : t('Show password','পাসওয়ার্ড দেখুন')}
                  >
                    <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                  </button>
                </div>
              </div>
              
              <div className="col-12 mt-4">
                <button 
                  type="submit" 
                  disabled={loading}
                  className="btn-book" 
                  style={{ width: "100%", padding: "12px 20px", border: "none", borderRadius: "4px", background: "var(--accent-color)", color: "#fff", fontWeight: "600" }}
                >
                  {loading ? t('Logging in...','লগইন হচ্ছে…') : t('Login as Compounder','কম্পাউন্ডার হিসেবে লগইন করুন')}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Lab Staff Form */}
        {role === 'technician' && (
          <form onSubmit={handleStaffLogin}>
            <input type="hidden" name="role" value="technician" />
            <div className="row gy-4">
              <div className="col-12">
                <label className="form-label" style={{ fontWeight: "600" }}>{t('Lab Staff Email','ল্যাব কর্মীর ইমেইল')}</label>
                <input 
                  type="email" 
                  name="identifier" 
                  className="form-control" 
                  placeholder={t('Lab Staff Email Address','ল্যাব কর্মীর ইমেইল')}
                  value={formData.technician.identifier}
                  onChange={(e) => setFormData(prev => ({ ...prev, technician: { ...prev.technician, identifier: e.target.value } }))}
                  required 
                />
              </div>
              <div className="col-12">
                <label className="form-label" style={{ fontWeight: "600" }}>{t('Password / PIN','পাসওয়ার্ড / পিন')}</label>
                <div className="position-relative">
                  <input 
                    type={showPassword ? "text" : "password"} 
                    name="pin" 
                    className="form-control pe-5" 
                    placeholder={t('Password','পাসওয়ার্ড')}
                    value={formData.technician.pin}
                    onChange={(e) => setFormData(prev => ({ ...prev, technician: { ...prev.technician, pin: e.target.value } }))}
                    required 
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="btn btn-link position-absolute end-0 top-50 translate-middle-y text-muted text-decoration-none pe-3"
                    style={{ zIndex: 5 }}
                    aria-label={showPassword ? t('Hide password','পাসওয়ার্ড লুকান') : t('Show password','পাসওয়ার্ড দেখুন')}
                  >
                    <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                  </button>
                </div>
              </div>
              
              <div className="col-12 mt-4">
                <button 
                  type="submit" 
                  disabled={loading}
                  className="btn-book" 
                  style={{ width: "100%", padding: "12px 20px", border: "none", borderRadius: "4px", background: "var(--accent-color)", color: "#fff", fontWeight: "600" }}
                >
                  {loading ? t('Logging in...','লগইন হচ্ছে…') : t('Login as Lab Staff','ল্যাব হিসেবে লগইন করুন')}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Admin Form */}
        {role === 'admin' && (
          <form onSubmit={handleStaffLogin}>
            <input type="hidden" name="role" value="admin" />
            <div className="row gy-4">
              <div className="col-12">
                <label className="form-label" style={{ fontWeight: "600" }}>{t('Admin Email','প্রশাসকের ইমেইল')}</label>
                <input 
                  type="email" 
                  name="identifier" 
                  className="form-control" 
                  placeholder={t('Admin Email Address','প্রশাসকের ইমেইল')}
                  value={formData.admin.identifier}
                  onChange={(e) => setFormData(prev => ({ ...prev, admin: { ...prev.admin, identifier: e.target.value } }))}
                  required 
                />
              </div>
              <div className="col-12">
                <label className="form-label" style={{ fontWeight: "600" }}>{t('Password / PIN','পাসওয়ার্ড / পিন')}</label>
                <div className="position-relative">
                  <input 
                    type={showPassword ? "text" : "password"} 
                    name="pin" 
                    className="form-control pe-5" 
                    placeholder={t('Password','পাসওয়ার্ড')}
                    value={formData.admin.pin}
                    onChange={(e) => setFormData(prev => ({ ...prev, admin: { ...prev.admin, pin: e.target.value } }))}
                    required 
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="btn btn-link position-absolute end-0 top-50 translate-middle-y text-muted text-decoration-none pe-3"
                    style={{ zIndex: 5 }}
                    aria-label={showPassword ? t('Hide password','পাসওয়ার্ড লুকান') : t('Show password','পাসওয়ার্ড দেখুন')}
                  >
                    <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                  </button>
                </div>
              </div>
              
              <div className="col-12 mt-4">
                <button 
                  type="submit" 
                  disabled={loading}
                  className="btn-book" 
                  style={{ width: "100%", padding: "12px 20px", border: "none", borderRadius: "4px", background: "var(--accent-color)", color: "#fff", fontWeight: "600" }}
                >
                  {loading ? t('Logging in...','লগইন হচ্ছে…') : t('Login as Admin','প্রশাসক হিসেবে লগইন করুন')}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
