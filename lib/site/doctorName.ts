// A directory entry may already contain the professional title.
export function doctorNameWithTitle(name?:string|null,fallback='Doctor') {
  const label=name?.trim();
  if(!label) return fallback;
  return /^(?:dr|prof|professor|doctor)\.?\s/i.test(label) ? label : 'Dr. '+label;
}
