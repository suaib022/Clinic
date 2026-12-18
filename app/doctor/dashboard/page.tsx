import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth/requireRole';

export default async function DoctorDashboard() {
    const { role } = await requireRole(['admin', 'doctor', 'compounder']);
    
    if (role !== 'doctor') {
        redirect('/login');
    }

    return (
        <main className="main pt-5" style={{ backgroundColor: '#F6FAF9' }}>
            <div className="d-flex align-items-stretch" style={{ minHeight: 'calc(100vh - 100px)' }}>
                <div className="flex-grow-1 p-4 p-md-5">
                    <div className="container-fluid max-w-1200 mx-auto">
                        <h2 style={{ color: '#08826F' }}>Doctor Dashboard</h2>
            <div className="row mt-4">
                <div className="col-md-4">
                    <div className="card shadow-sm border-0 rounded-0 mb-3">
                        <div className="card-body">
                            <h5>Appointments</h5>
                            <p className="small text-muted">View and manage today's and upcoming appointments.</p>
                            <Link href="/doctor/appointments" className="btn btn-sm text-white" style={{ backgroundColor: '#0B9F8A' }}>View Appointments</Link>
                        </div>
                    </div>
                </div>
                <div className="col-md-4">
                    <div className="card shadow-sm border-0 rounded-0 mb-3">
                        <div className="card-body">
                            <h5>Patient History</h5>
                            <p className="small text-muted">Access medical records and past visits for your patients.</p>
                            <Link href="/doctor/patients" className="btn btn-sm text-white" style={{ backgroundColor: '#0B9F8A' }}>View Records</Link>
                        </div>
                    </div>
                </div>
                <div className="col-md-4">
                    <div className="card shadow-sm border-0 rounded-0 mb-3">
                        <div className="card-body">
                            <h5>Leave Requests</h5>
                            <p className="small text-muted">Request time off or partial day breaks.</p>
                            <Link href="/doctor/leave" className="btn btn-sm text-white" style={{ backgroundColor: '#0B9F8A' }}>Manage Leave</Link>
                        </div>
                    </div>
                </div>
            </div>
            </div>
            </div>
            </div>
        </main>
    );
}
