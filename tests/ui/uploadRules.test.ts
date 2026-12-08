import { describe, expect, it } from 'vitest';
import { prescriptionUploadError as err } from '@/lib/records/uploadRules';

const visit = { doctor_id: 'd1', status: 'prescription_pending' };
const done = { doctor_id: 'd1', status: 'completed' };

describe('prescriptionUploadError', () => {
    it('lets the visit doctor and their compounder upload', () => {
        expect(err({ role: 'doctor', userId: 'd1' }, visit)).toBeNull();
        expect(err({ role: 'compounder', assignedDoctorId: 'd1' }, visit)).toBeNull();
    });
    it('refuses other staff and unlinked staff uploads', () => {
        expect(err({ role: 'doctor', userId: 'd2' }, visit)).toBeTruthy();
        expect(err({ role: 'compounder', assignedDoctorId: 'd2' }, visit)).toBeTruthy();
        expect(err({ role: 'compounder', assignedDoctorId: null }, { doctor_id: null })).toBeTruthy();
        expect(err({ role: 'admin', userId: 'd1' }, visit)).toBeTruthy();
        expect(err({ role: 'doctor', userId: 'd1' })).toBeTruthy();
    });
    it('ends staff access when the visit closes', () => {
        for (const status of ['completed', 'cancelled', 'no_show']) {
            expect(err({ role: 'doctor', userId: 'd1' }, { doctor_id: 'd1', status })).toBeTruthy();
            expect(err({ role: 'compounder', assignedDoctorId: 'd1' }, { doctor_id: 'd1', status })).toBeTruthy();
        }
    });
    it('lets the patient upload only once the visit is done', () => {
        expect(err({ role: 'patient' }, done)).toBeNull();
        expect(err({ role: 'patient' }, { status: 'prescription_pending' })).toBeNull();
        expect(err({ role: 'patient' }, { status: 'scheduled' })).toBeTruthy();
        expect(err({ role: 'patient' })).toBeNull();
    });
});
