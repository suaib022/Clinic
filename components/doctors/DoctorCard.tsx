import type { Doctor } from '@/app/doctors/DoctorsClient';

const SOCIALS: { key: keyof NonNullable<Doctor['social_links']>; icon: string; label: string }[] = [
  { key: 'linkedin', icon: 'bi-linkedin', label: 'LinkedIn' },
  { key: 'facebook', icon: 'bi-facebook', label: 'Facebook' },
  { key: 'twitter', icon: 'bi-twitter', label: 'Twitter' },
  { key: 'youtube', icon: 'bi-youtube', label: 'YouTube' },
];

export default function DoctorCard({ doc }: { doc: Doctor }) {
  const profileHref = `/doctors/${doc.id}`;
  const links = SOCIALS.filter((s) => doc.social_links?.[s.key]);

  return (
    <article className="cl-doctor-card">
      <a href={profileHref} className="cl-doctor-photo" aria-label={`View ${doc.name}`}>
        <img
          src={doc.image_url || 'assets/img/health/default-doctor.webp'}
          alt={doc.name}
          loading="lazy"
          onError={(e) => {
            const img = e.currentTarget;
            img.onerror = null;
            img.src = 'assets/img/health/default-doctor.webp';
          }}
        />
      </a>
      <div className="cl-doctor-body">
        {doc.departments?.name && <span className="cl-doctor-tag">{doc.departments.name}</span>}
        <h3 className="cl-doctor-name"><a href={profileHref}>{doc.name}</a></h3>
        <p className="cl-doctor-role">{doc.designation}</p>
        {doc.hospital && <p className="cl-doctor-hospital"><i className="bi bi-building" aria-hidden="true" />{doc.hospital}</p>}
        <div className="cl-doctor-foot">
          <div className="cl-doctor-socials">
            {links.map((s) => (
              <a key={s.key} href={doc.social_links?.[s.key] ?? '#'} target="_blank" rel="noreferrer" aria-label={`${doc.name} on ${s.label}`}>
                <i className={`bi ${s.icon}`} aria-hidden="true" />
              </a>
            ))}
          </div>
          <a className="cl-pill-btn cl-doctor-cta" href={profileHref}>View profile</a>
        </div>
      </div>
    </article>
  );
}
