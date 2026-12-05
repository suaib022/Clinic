// Public-site copy and structure, mirrored from the reference design.
// Phone, email, stats and testimonial names are placeholders: replace with real clinic details.

export const SITE = {
  name: 'Clinic',
  phone: '+1 (555) 987-6543',
  phoneHref: 'tel:+15559876543',
  email: 'hello@clinic.com',
  address: '123 Creative Boulevard, Design District, NY 10012',
};

export type Service = {
  slug: string;
  name: string;
  short: string;
  img: string;
  hours: string;
  leadKeyword: string; // matched against doctors.designation to find a real lead specialist
  overview: string;
  treat: string[];
  expect: string;
  approach: string;
  tech: string;
  who: string[];
  insurance: string;
  why: { icon: string; title: string; text: string }[];
};

export const SERVICES: Service[] = [
  {
    slug: 'cardiology', name: 'Cardiology', img: '/assets/img/health/cardiology-1.webp',
    short: 'Heart screening, cardiac imaging, and long term rhythm care led by senior cardiologists.',
    hours: 'Monday to Saturday, 8 am to 8 pm', leadKeyword: 'cardio',
    overview: 'Our cardiology team looks after your heart at every stage, from routine screening to long term management of complex conditions. Senior cardiologists review every case in person.',
    treat: ['High blood pressure and cholesterol', 'Chest pain and breathlessness', 'Irregular heartbeat and palpitations', 'Heart failure and valve conditions', 'Recovery after a heart attack'],
    expect: 'Your first visit includes a consultation, an ECG, and an echo where needed. Most patients leave with a clear diagnosis and a written care plan on the same day.',
    approach: 'We start with a full picture of your heart health, not just the symptom that brought you in. Your cardiologist reviews your history, risk factors, and family background before recommending tests, so nothing is ordered that you do not need.',
    tech: 'Our cardiac suite includes 3D echocardiography, CT angiography, treadmill and stress testing, and 24 hour Holter monitoring. All studies are read in house, usually on the same day.',
    who: ['Chest pain, breathlessness, or palpitations', 'High blood pressure or cholesterol that is hard to control', 'A family history of heart disease before the age of 60', 'Follow up after a heart attack, stent, or bypass surgery'],
    insurance: 'Cardiology consultations and most diagnostic tests are covered by major insurers. Our care coordinator confirms your cover before any procedure and shares a clear cost estimate in writing.',
    why: [
      { icon: 'bi-heart-pulse', title: 'Advanced cardiac imaging', text: '3D echo, CT angiography, and 24 hour Holter monitoring on site, read by the cardiologist who treats you.' },
      { icon: 'bi-lightning-charge', title: 'Rapid chest pain pathway', text: 'Chest pain is assessed within minutes with ECG and troponin testing, day or night.' },
      { icon: 'bi-activity', title: 'Long term rhythm care', text: 'Pacemaker checks, blood pressure clinics, and lifestyle coaching keep your heart on track.' },
    ],
  },
  {
    slug: 'neurology', name: 'Neurology', img: '/assets/img/health/neurology-2.webp',
    short: 'Brain and nerve care backed by high resolution MRI and a dedicated stroke response team.',
    hours: 'Monday to Saturday, 9 am to 6 pm', leadKeyword: 'neuro',
    overview: 'Our neurology department cares for conditions of the brain, spine, and nerves. High resolution imaging and a dedicated stroke response team support fast, accurate decisions.',
    treat: ['Migraine and chronic headache', 'Stroke and stroke prevention', 'Epilepsy and seizures', 'Memory and movement disorders', 'Nerve pain and numbness'],
    expect: 'After a detailed history and examination, your neurologist may arrange an MRI, CT, or nerve study. Results are explained in plain language with a plan you can follow.',
    approach: 'Neurological symptoms can be worrying, so we focus on giving you a clear answer quickly. Your neurologist takes a detailed history, performs a full examination, and explains what each test is for before it is booked.',
    tech: 'A 3 Tesla MRI and a 128 slice CT scanner sit on the same floor as the clinic, alongside EEG and nerve conduction studies. Scans are reviewed jointly by neurologists and radiologists.',
    who: ['Frequent or severe headaches and migraine', 'Seizures, fainting, or unexplained blackouts', 'Numbness, weakness, tremor, or balance problems', 'Memory changes or confusion in older adults'],
    insurance: 'Consultations, imaging, and EEG are covered under most plans. For long term conditions we help you set up a treatment plan that works with your insurer’s requirements.',
    why: [
      { icon: 'bi-cpu', title: 'High resolution MRI', text: 'A 3 Tesla MRI and CT scanner on the same floor as the clinic mean scans and reviews happen in one visit.' },
      { icon: 'bi-lightning-charge', title: 'Stroke response team', text: 'A dedicated stroke pathway with imaging and treatment ready around the clock.' },
      { icon: 'bi-clipboard2-pulse', title: 'Headache and epilepsy clinics', text: 'Focused clinics for migraine, seizures, and memory concerns with structured follow up.' },
    ],
  },
  {
    slug: 'orthopedics', name: 'Orthopedics', img: '/assets/img/health/orthopedics-1.webp',
    short: 'Joint, spine, and sports injury treatment with guided rehabilitation after every procedure.',
    hours: 'Monday to Saturday, 8 am to 7 pm', leadKeyword: 'ortho',
    overview: 'From sports injuries to joint replacement, our orthopedic surgeons and physiotherapists plan treatment and recovery together so you return to movement with confidence.',
    treat: ['Knee, hip, and shoulder pain', 'Fractures and sports injuries', 'Back and neck conditions', 'Arthritis and joint replacement', 'Guided rehabilitation after surgery'],
    expect: 'Your surgeon will examine the joint, review X rays or scans, and discuss both surgical and non surgical options. A physiotherapist joins your care from the first week.',
    approach: 'We treat the cause of pain, not only the pain itself. Surgery is recommended only when conservative care will not restore your movement, and every plan includes rehabilitation from day one.',
    tech: 'Digital X ray, MRI, and ultrasound guided injections are available on site, and our operating rooms are equipped for minimally invasive joint and spine procedures.',
    who: ['Knee, hip, shoulder, or back pain that limits daily life', 'Sports injuries, sprains, and fractures', 'Arthritis that no longer responds to medication', 'Recovery and physiotherapy after surgery'],
    insurance: 'Most orthopedic procedures, including joint replacement, are covered with prior approval. Our team handles the paperwork and confirms your cover before admission.',
    why: [
      { icon: 'bi-bandaid', title: 'Joint replacement expertise', text: 'Hip and knee replacements with minimally invasive techniques and same week rehabilitation.' },
      { icon: 'bi-lightning-charge', title: 'Sports injury clinic', text: 'Fast assessment of ligament, tendon, and fracture injuries with imaging on site.' },
      { icon: 'bi-person-walking', title: 'Rehab planned with you', text: 'Physiotherapists join your care from the first week and adjust the plan as you recover.' },
    ],
  },
  {
    slug: 'pediatrics', name: 'Pediatrics', img: '/assets/img/health/pediatrics-3.webp',
    short: 'Gentle, family centered care for newborns, children, and teens, from checkups to specialist visits.',
    hours: 'Every day, 8 am to 9 pm', leadKeyword: 'pediat',
    overview: 'Our pediatric team offers gentle, family centered care for newborns, children, and teens. Nurses trained to work at a child’s pace make every visit calmer.',
    treat: ['Newborn and well child checkups', 'Vaccination and growth monitoring', 'Fever, cough, and infections', 'Allergy and asthma care', 'Nutrition and development advice'],
    expect: 'Visits are unhurried and parents stay with their child throughout. You leave with clear guidance on medicines, warning signs, and when to come back.',
    approach: 'Children are not small adults, so every part of the visit is designed around them. Appointments are unhurried, examinations are explained in simple words, and parents stay with their child throughout.',
    tech: 'The pediatric wing has its own waiting area, treatment rooms, and a short stay observation unit, with child sized equipment and nurses trained in pediatric care.',
    who: ['Newborn checks and vaccinations', 'Fever, cough, allergies, and stomach problems', 'Growth, feeding, or development concerns', 'Asthma and other long term childhood conditions'],
    insurance: 'Well child visits and vaccinations are covered by most family plans. We keep a digital record of your child’s immunisations that you can access at any time.',
    why: [
      { icon: 'bi-balloon-heart', title: 'Child friendly spaces', text: 'Separate waiting areas, play corners, and nurses trained to work at a child’s pace.' },
      { icon: 'bi-graph-up', title: 'Vaccination and growth tracking', text: 'A complete immunisation schedule and growth reviews from birth through the teenage years.' },
      { icon: 'bi-people', title: 'Parents stay involved', text: 'You stay with your child throughout, and every plan is explained in plain language.' },
    ],
  },
  {
    slug: 'diagnostics', name: 'Diagnostics', img: '/assets/img/health/laboratory-3.webp',
    short: 'On site laboratory and imaging with most reports shared securely on the same day.',
    hours: 'Every day, 7 am to 10 pm', leadKeyword: 'patholog',
    overview: 'Our on site laboratory and imaging center give your doctor a complete picture in a single visit. Most reports are shared securely on the same day.',
    treat: ['Complete blood and urine panels', 'X ray, ultrasound, CT, and MRI', 'ECG, echo, and stress testing', 'Bone density scans', 'Preventive health checkups'],
    expect: 'Walk in or book a slot online. Samples are collected by trained staff, and your reports arrive through a secure patient link with a summary from the reviewing specialist.',
    approach: 'Accurate results depend on careful collection and expert review. Every sample is handled by trained staff, every scan is read by a specialist, and unusual findings are flagged to your doctor the same day.',
    tech: 'Our laboratory is accredited for haematology, biochemistry, and microbiology, and the imaging suite includes digital X ray, ultrasound, CT, MRI, and bone density scanning.',
    who: ['Annual health checkups and preventive screening', 'Tests requested by your doctor before or after treatment', 'Pre employment and travel medicals', 'Home sample collection for elderly or bed bound patients'],
    insurance: 'Diagnostic tests ordered by a doctor are usually covered. Walk in preventive packages are priced transparently and listed at the front desk.',
    why: [
      { icon: 'bi-file-earmark-medical', title: 'Same day reports', text: 'Most blood, urine, and imaging reports are shared through your secure patient link the same day.' },
      { icon: 'bi-upc-scan', title: 'Full imaging suite', text: 'X ray, ultrasound, CT, and MRI in one building, with radiologists reviewing every scan.' },
      { icon: 'bi-house-heart', title: 'Home sample collection', text: 'Trained phlebotomists collect samples at home across the city, six days a week.' },
    ],
  },
  {
    slug: 'emergency-care', name: 'Emergency Care', img: '/assets/img/health/emergency-1.webp',
    short: 'A 24/7 emergency unit with rapid triage, critical care beds, and ambulance support.',
    hours: 'Open 24 hours, every day', leadKeyword: 'emergen',
    overview: 'Our emergency unit is open day and night with doctors, critical care nurses, and ambulance support on site. Rapid triage means the most urgent cases are seen first.',
    treat: ['Chest pain and suspected stroke', 'Accidents, fractures, and burns', 'Severe breathing difficulty', 'High fever and dehydration', 'Poisoning and allergic reactions'],
    expect: 'A triage nurse assesses you on arrival and a doctor sees you within minutes for urgent cases. Imaging, lab work, and critical care beds are all a few steps away.',
    approach: 'In an emergency, time matters most. A triage nurse assesses you within minutes of arrival, and life threatening conditions are treated immediately by our emergency physicians and critical care team.',
    tech: 'The unit has dedicated resuscitation bays, bedside ultrasound, a CT scanner next to the emergency floor, and direct access to the intensive care unit and operating rooms.',
    who: ['Chest pain, stroke symptoms, or severe breathing difficulty', 'Accidents, deep cuts, burns, and fractures', 'High fever, dehydration, or severe allergic reactions', 'Poisoning or overdose'],
    insurance: 'Emergency care is provided first and billing is handled afterwards. Cashless admission is available for most insurers, and our coordinators assist your family with the process.',
    why: [
      { icon: 'bi-clock-history', title: 'Open 24 hours, every day', text: 'Doctors, critical care nurses, and imaging are available at all hours, including public holidays.' },
      { icon: 'bi-speedometer2', title: 'Rapid triage', text: 'A triage nurse assesses you on arrival and the most urgent cases are seen within minutes.' },
      { icon: 'bi-truck', title: 'Ambulance support', text: 'Our own ambulance fleet with trained paramedics reaches most of the city in under 20 minutes.' },
    ],
  },
];

export const STEPS = [
  { title: 'Book a Time', text: 'Request a slot online or by phone and get a confirmed time within one working day.' },
  { title: 'Meet Your Doctor', text: 'An unhurried consultation with a specialist who reviews your history in full.' },
  { title: 'Get Tested on Site', text: 'Lab work and imaging are done in the same building, often on the same day.' },
  { title: 'Follow Your Plan', text: 'You leave with a written plan and a care coordinator who checks on your progress.' },
];

export const FAQS = [
  { q: 'How do I book an appointment?', a: 'Use the Book appointment button, choose a doctor and a time that suits you, and you will receive a confirmation. You can also call us and our team will book it for you.' },
  { q: 'Do you accept health insurance?', a: 'We work with most major insurers. Our care coordinator confirms your cover before any procedure and shares a clear cost estimate in writing.' },
  { q: 'Is emergency care available at night?', a: 'Yes. Our emergency unit is open 24 hours a day, every day of the year, with doctors and critical care nurses on site.' },
  { q: 'What should I bring to my first visit?', a: 'Bring a photo ID, your insurance details if you have them, any previous reports or scans, and a list of the medicines you currently take.' },
  { q: 'Can I see my reports online?', a: 'Yes. Most reports are shared through your secure patient link, usually on the same day, with a summary from the reviewing specialist.' },
];

export const TICKER = ['24/7 Emergency Care', 'Same Day Reports', 'Cashless Insurance', 'Specialist Doctors', 'Home Sample Collection'];

export const SCREENINGS = [
  { n: '01', icon: 'bi-heart-pulse', title: 'Heart Health', text: 'ECG, echo, and stress testing to catch cardiac risk early, with a cardiologist reviewing every result.', tag: 'Results within 24 hours' },
  { n: '02', icon: 'bi-droplet', title: 'Blood Panels', text: 'Complete blood work for sugar, cholesterol, thyroid, vitamins, and organ function, collected in one visit.', tag: 'Same day reports' },
  { n: '03', icon: 'bi-cpu', title: 'Neuro Imaging', text: 'High resolution MRI and CT scans read by senior radiologists and shared securely with your doctor.', tag: 'MRI and CT on site' },
  { n: '04', icon: 'bi-capsule', title: 'Bone Density', text: 'Low dose scans that track bone strength over time and guide prevention as you age.', tag: '15 minute scan' },
];

export const SCOPE = [
  { icon: 'bi-bullseye', title: 'Accurate Diagnosis', text: 'Advanced imaging and on-site laboratory testing give your doctor a complete picture of your health. From routine tests to specialist diagnostics, we help identify concerns early and guide you toward the right treatment.' },
  { icon: 'bi-arrow-repeat', title: 'Guided Recovery', text: 'After treatment, a care coordinator and your specialist stay in touch with clear instructions, scheduled follow ups, and rehabilitation support until you are back to your routine.' },
  { icon: 'bi-shield-check', title: 'Preventive Health', text: 'Regular screening, vaccination, and lifestyle guidance help you stay ahead of problems, so small concerns never turn into large ones.' },
];

export const FEATURES = [
  { icon: 'bi-fingerprint', title: 'Personal Care Plans', text: 'A clear treatment roadmap shaped around your history, goals, and daily routine.' },
  { icon: 'bi-calendar-check', title: 'Fast Appointments', text: 'Consultations, scans, and lab work arranged in a single visit wherever possible.' },
  { icon: 'bi-heart-pulse', title: 'Patient First Support', text: 'Proactive follow ups and clear guidance that keep your recovery on track.' },
];

export const STATS = [
  { value: '25+', label: 'Years of excellence' },
  { value: '15000+', label: 'Patients served' },
  { value: '50+', label: 'Medical specialists' },
  { value: '24/7', label: 'Emergency care' },
];

export const TESTIMONIALS = [
  { quote: 'From the first call to the follow up visit, every step was explained clearly. I never felt rushed.', name: 'Helen Ward', role: 'Cardiology patient', img: '/assets/img/person/person-f-5.webp' },
  { quote: 'The pediatric team made my son feel safe. We were seen on time and left with a clear plan.', name: 'Arjun Mehta', role: 'Parent, Pediatrics', img: '/assets/img/person/person-m-3.webp' },
  { quote: 'My reports arrived the same evening and the doctor called to walk me through every result.', name: 'Marco Silva', role: 'Diagnostics patient', img: '/assets/img/person/person-m-7.webp' },
  { quote: 'Physiotherapy started in the first week after surgery and I was walking sooner than I expected.', name: 'Laura Bennett', role: 'Orthopedics patient', img: '/assets/img/person/person-f-9.webp' },
];

export const VALUES = [
  { icon: 'bi-chat-heart', title: 'Compassion First', text: 'We listen before we treat and explain every step in plain language.' },
  { icon: 'bi-shield-check', title: 'Safety Always', text: 'Hospital grade sterility and checklists protect you at every stage.' },
  { icon: 'bi-clipboard2-check', title: 'Clinical Excellence', text: 'Senior specialists review complex cases together before treatment begins.' },
  { icon: 'bi-people', title: 'One Team', text: 'Doctors, nurses, and therapists plan your recovery as a single team.' },
];
