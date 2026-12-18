import { HOSPITAL_NAME, HOSPITAL_NAME_BN } from '@/lib/site/brand';

// Logo used in the header, footer, login and slips: app icon plus the hospital name in English and Bangla.
export default function BrandMark({ size = 36, light = false, as: Tag = 'span' }: { size?: number; light?: boolean; as?: 'span' | 'h1' }) {
  return (
    <Tag className={`oc-brand${light ? ' is-light' : ''}`} style={{ margin: 0 }}>
      <img src="/assets/img/oushodh-icon.png" alt="" width={size} height={size} />
      <span className="oc-brand-text">
        <b>{HOSPITAL_NAME}</b>
        <small lang="bn">{HOSPITAL_NAME_BN}</small>
      </span>
    </Tag>
  );
}
