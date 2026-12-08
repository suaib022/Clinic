import Link from 'next/link';

export default function SlipUnavailable({ title = 'This slip is private.' }: { title?: string }) {
    return (
        <div className="container py-5 text-center">
            <h3>{title}</h3>
            <p className="text-muted">Sign in as the patient who booked the appointment to see it. Your appointment and any payment are saved.</p>
            <Link href="/login" className="btn btn-primary mt-2">Sign in</Link>
        </div>
    );
}
