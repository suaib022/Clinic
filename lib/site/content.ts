// Public-site copy. The Aura assistant is fed from these pages, so state only what the clinic and this app really do.
// Testimonials are illustrative examples, not real reviews. No phone number or email is published yet:
// add real ones here and to the contact page before launch.

export const SITE = {
  name: process.env.NEXT_PUBLIC_HOSPITAL_NAME || 'Oushodh Clinic',
  address: 'Dhaka, Bangladesh',
  emergency: '999',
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
  why: { icon: string; title: string; text: string }[];
};

export const SERVICES: Service[] = [
  {
    slug: 'cardiology', name: 'Cardiology', img: '/assets/img/health/cardiology-1.webp',
    short: 'Consultation and follow up for heart disease, high blood pressure and chest symptoms.',
    hours: 'By appointment, Saturday to Thursday', leadKeyword: 'cardio',
    overview: 'Our cardiologists look after heart and blood pressure problems, from a first check to long term follow up. Sudden or severe chest pain is an emergency: call 999 or come to the emergency unit.',
    treat: ['High blood pressure and cholesterol', 'Chest pain and breathlessness', 'Irregular heartbeat and palpitations', 'Heart failure and valve conditions', 'Recovery after a heart attack'],
    expect: 'Your doctor asks about your symptoms and history, examines you and, if needed, advises tests such as an ECG or an echo. You receive a prescription and advice on follow up.',
    approach: 'We look at the whole picture: symptoms, blood pressure, diabetes, smoking and family history, and recommend only the tests that help decide your treatment.',
    tech: 'Cardiology works with our coronary care unit and cath lab teams for patients who need closer monitoring or catheter based treatment.',
    who: ['Chest pain, breathlessness, or palpitations', 'High blood pressure or cholesterol that is hard to control', 'A family history of heart disease before the age of 60', 'Follow up after a heart attack, stent, or bypass surgery'],
    why: [
      { icon: 'bi-heart-pulse', title: 'Heart specialists', text: 'Consultants in cardiology, cardiac surgery and paediatric cardiology are listed with their degrees.' },
      { icon: 'bi-calendar-check', title: 'Book online', text: 'Pick a doctor and a time slot online and get your serial number straight away.' },
      { icon: 'bi-folder2-open', title: 'Records in one place', text: 'Your prescriptions and reports stay in your patient account, ready for the next visit.' },
    ],
  },
  {
    slug: 'neurology', name: 'Neurology', img: '/assets/img/health/neurology-2.webp',
    short: 'Care for headache, stroke, epilepsy, nerve and memory problems.',
    hours: 'By appointment, Saturday to Thursday', leadKeyword: 'neuro',
    overview: 'Our neurology team cares for conditions of the brain, spine and nerves. Sudden weakness, face drooping or trouble speaking may be a stroke: call 999 at once.',
    treat: ['Migraine and chronic headache', 'Stroke and stroke prevention', 'Epilepsy and seizures', 'Memory and movement disorders', 'Nerve pain and numbness'],
    expect: 'After a detailed history and examination your neurologist may advise a scan or a nerve test, then explains the results and the plan in plain language.',
    approach: 'Neurological symptoms can be worrying, so we aim to explain what each test is for and what the result means for you.',
    tech: 'Neurology works with our neurosurgery, stroke and imaging departments when a case needs more than medicine.',
    who: ['Frequent or severe headaches and migraine', 'Seizures, fainting, or unexplained blackouts', 'Numbness, weakness, tremor, or balance problems', 'Memory changes or confusion in older adults'],
    why: [
      { icon: 'bi-activity', title: 'Connected teams', text: 'Neuro medicine, neurosurgery and stroke care are available in the same hospital.' },
      { icon: 'bi-calendar-check', title: 'Book online', text: 'Pick a doctor and a time slot online and get your serial number straight away.' },
      { icon: 'bi-folder2-open', title: 'Records in one place', text: 'Your prescriptions and reports stay in your patient account, ready for the next visit.' },
    ],
  },
  {
    slug: 'orthopedics', name: 'Orthopedics', img: '/assets/img/health/orthopedics-1.webp',
    short: 'Treatment for joint, bone, back and sports injuries, with rehabilitation advice.',
    hours: 'By appointment, Saturday to Thursday', leadKeyword: 'ortho',
    overview: 'Our orthopaedic surgeons treat fractures, joint pain, sports injuries and spine related problems, with surgery when it is needed.',
    treat: ['Knee, hip, and shoulder pain', 'Fractures and sports injuries', 'Back and neck conditions', 'Arthritis and joint replacement', 'Guided rehabilitation after surgery'],
    expect: 'Your surgeon examines the joint, reviews any X-rays or scans you bring or advises new ones, and explains both surgical and non surgical options.',
    approach: 'Surgery is advised only when simpler treatment is unlikely to help, and recovery is planned along with the treatment.',
    tech: 'Physical medicine and physiotherapy support patients recovering from injury or surgery.',
    who: ['Knee, hip, shoulder, or back pain that limits daily life', 'Sports injuries, sprains, and fractures', 'Arthritis that no longer responds to medication', 'Recovery and physiotherapy after surgery'],
    why: [
      { icon: 'bi-person-walking', title: 'Recovery support', text: 'Physical medicine specialists help you get moving again after injury or surgery.' },
      { icon: 'bi-calendar-check', title: 'Book online', text: 'Pick a doctor and a time slot online and get your serial number straight away.' },
      { icon: 'bi-folder2-open', title: 'Records in one place', text: 'Your prescriptions and reports stay in your patient account, ready for the next visit.' },
    ],
  },
  {
    slug: 'pediatrics', name: 'Pediatrics', img: '/assets/img/health/pediatrics-3.webp',
    short: 'Health care for newborns, children and teenagers, including vaccination.',
    hours: 'By appointment, Saturday to Thursday', leadKeyword: 'pediat',
    overview: 'Our child specialists care for babies, children and teenagers, from routine checks and vaccines to specialist problems.',
    treat: ['Newborn and well child checkups', 'Vaccination and growth monitoring', 'Fever, cough, and infections', 'Allergy and asthma care', 'Nutrition and development advice'],
    expect: 'Bring your child\'s vaccination card and any earlier reports. The doctor examines your child and explains medicines, warning signs and when to return.',
    approach: 'Parents stay with their child, and we take the time to answer your questions.',
    tech: 'The hospital also has neonatal intensive care, a vaccination center and paediatric specialists for heart, kidney, nerve, stomach and surgical problems.',
    who: ['Newborn checks and vaccinations', 'Fever, cough, allergies, and stomach problems', 'Growth, feeding, or development concerns', 'Asthma and other long term childhood conditions'],
    why: [
      { icon: 'bi-balloon-heart', title: 'Child specialists', text: 'Paediatricians and paediatric sub specialists are available in one place.' },
      { icon: 'bi-calendar-check', title: 'Book online', text: 'Pick a doctor and a time slot online and get your serial number straight away.' },
      { icon: 'bi-people', title: 'Family accounts', text: 'Keep each child\'s appointments and records under your own patient account.' },
    ],
  },
  {
    slug: 'diagnostics', name: 'Diagnostics', img: '/assets/img/health/laboratory-3.webp',
    short: 'Laboratory tests and imaging, with reports delivered to your patient account.',
    hours: 'Saturday to Thursday', leadKeyword: 'patholog',
    overview: 'The laboratory and imaging department supports your doctor with test results. Finished lab reports appear in your patient account and you get a notification.',
    treat: ['Complete blood and urine panels', 'X ray, ultrasound, CT, and MRI', 'ECG, echo, and stress testing', 'Bone density scans', 'Preventive health checkups'],
    expect: 'When your doctor orders a test, the lab sees the order. Give your sample or attend for imaging, then collect the report from your account once it is ready.',
    approach: 'Reports are attached to the visit that asked for them, so your doctor can read them in context.',
    tech: 'Services include routine blood and urine tests and radiology. Ask at reception about the preparation, timing and price of a particular test.',
    who: ['Annual health checkups and preventive screening', 'Tests requested by your doctor before or after treatment', 'Pre employment and travel medicals', 'Home sample collection for elderly or bed bound patients'],
    why: [
      { icon: 'bi-file-earmark-medical', title: 'Reports online', text: 'Lab reports are saved to your patient account as soon as they are published.' },
      { icon: 'bi-bell', title: 'Ready notifications', text: 'You are notified when a report is ready.' },
      { icon: 'bi-shield-lock', title: 'Access you can check', text: 'Your access log shows who opened your records and when.' },
    ],
  },
  {
    slug: 'emergency-care', name: 'Emergency Care', img: '/assets/img/health/emergency-1.webp',
    short: 'Round the clock care for accidents and sudden serious illness.',
    hours: 'Open 24 hours, every day', leadKeyword: 'emergen',
    overview: 'Our accident and emergency department is open day and night. For a life threatening emergency call 999 or come straight in; do not wait for an online appointment or a chat reply.',
    treat: ['Chest pain and suspected stroke', 'Accidents, fractures, and burns', 'Severe breathing difficulty', 'High fever and dehydration', 'Poisoning and allergic reactions'],
    expect: 'You are assessed on arrival and the most serious cases are treated first, so waiting time depends on how urgent each case is.',
    approach: 'Safety comes first: stabilise the patient, then investigate and decide on admission or follow up.',
    tech: 'The emergency department works with our intensive care, coronary care and surgical teams.',
    who: ['Chest pain, stroke symptoms, or severe breathing difficulty', 'Accidents, deep cuts, burns, and fractures', 'High fever, dehydration, or severe allergic reactions', 'Poisoning or overdose'],
    why: [
      { icon: 'bi-clock-history', title: 'Open 24 hours', text: 'Emergency care is available every day, including holidays.' },
      { icon: 'bi-speedometer2', title: 'Urgent cases first', text: 'Patients are triaged on arrival.' },
      { icon: 'bi-hospital', title: 'Critical care', text: 'ICU and CCU are available for patients who need close monitoring.' },
    ],
  },
];

export const STEPS = [
  { title: 'Book a Slot', text: 'Choose a department, doctor, date and time online. You get a serial number for that day.' },
  { title: 'Pay Your Way', text: 'Pay the consultation fee online by card or mobile banking, or in cash at the hospital counter.' },
  { title: 'See Your Doctor', text: 'Arrive 15 minutes early and bring earlier reports. Follow the queue until your serial is called.' },
  { title: 'Follow Up', text: 'Find your prescription and reports in your patient account, and tell us how the visit went.' },
];

export const FAQS = [
  { q: 'How do I book an appointment?', a: 'Open Book appointment, choose a department, doctor, date and free time slot, then confirm. You get a serial number and a booking slip.' },
  { q: 'How can I pay the consultation fee?', a: 'Online through SSLCommerz (card, bKash, Nagad, Rocket or net banking), or in cash at the hospital counter on the day of your visit. The fee for each doctor is shown before you confirm.' },
  { q: 'Can I book for a family member?', a: 'Yes. One patient account can hold several family members. Choose who the appointment is for when you book.' },
  { q: 'What should I bring to my visit?', a: 'Your booking slip or serial number, earlier prescriptions and reports, and a list of the medicines you take now. Please arrive at least 15 minutes early.' },
  { q: 'Where can I see my prescriptions and lab reports?', a: 'Sign in to your patient account. Prescriptions and published lab reports are saved there, and you are notified when a lab report is ready.' },
  { q: 'Who can see my medical records?', a: 'A doctor can open your records only while you have an active visit with them. Your access log shows who viewed or added records, and when.' },
  { q: 'What should I do in an emergency?', a: 'Call 999 or come straight to the accident and emergency department, which is open 24 hours. Do not wait for an online appointment.' },
];


export const SCREENINGS = [
  { n: '01', icon: 'bi-heart-pulse', title: 'Heart Health', text: 'A cardiologist reviews your blood pressure, symptoms and risk factors and advises tests such as ECG or echo.', tag: 'Cardiology' },
  { n: '02', icon: 'bi-droplet', title: 'Diabetes and Thyroid', text: 'Blood sugar, thyroid and related tests, followed up by medicine or endocrinology specialists.', tag: 'Endocrinology' },
  { n: '03', icon: 'bi-clipboard2-pulse', title: 'General Check-up', text: 'A preventive visit to look for common problems early and plan what to watch.', tag: 'Health Check-up' },
  { n: '04', icon: 'bi-shield-plus', title: 'Vaccination', text: 'Vaccines for children and adults, with advice on the schedule that suits your age.', tag: 'Vaccination Center' },
];

export const SCOPE = [
  { icon: 'bi-bullseye', title: 'Diagnosis', text: 'Specialist consultation backed by laboratory tests and imaging, with reports kept in your patient account.' },
  { icon: 'bi-arrow-repeat', title: 'Treatment and Follow Up', text: 'Medical and surgical departments, intensive care and rehabilitation, with your history available at the next visit.' },
  { icon: 'bi-shield-check', title: 'Preventive Health', text: 'Check-ups, vaccination and diet advice to stay ahead of problems.' },
];

export const FEATURES = [
  { icon: 'bi-calendar-check', title: 'Online Booking', text: 'See each doctor\'s free slots and book without standing in line.' },
  { icon: 'bi-people', title: 'Live Queue', text: 'Follow your serial on the day of your visit and see how the queue is moving.' },
  { icon: 'bi-folder2-open', title: 'Your Records', text: 'Prescriptions, reports and visit history for your whole family in one account.' },
];

export const STATS = [
  { value: '200+', label: 'Doctors listed' },
  { value: '55', label: 'Departments and units' },
  { value: 'Online', label: 'Appointment booking' },
  { value: '24/7', label: 'Emergency care' },
];

export const TESTIMONIALS = [
  { quote: 'I booked my mother\'s cardiology visit from home and we reached just before her serial was called.', name: 'Sabbir H.', role: 'Son of a cardiology patient' },
  { quote: 'The doctor explained my daughter\'s fever plainly and told us exactly when to come back.', name: 'Taslima K.', role: 'Parent, Paediatrics' },
  { quote: 'My lab report was in my account, so I did not have to travel again just to collect it.', name: 'Rafiqul I.', role: 'Diagnostics patient' },
  { quote: 'Having my old prescriptions in one place made the follow up much easier.', name: 'Sharmin A.', role: 'Medicine patient' },
];

export const VALUES = [
  { icon: 'bi-chat-heart', title: 'Compassion First', text: 'Listen before treating, and explain each step in plain language.' },
  { icon: 'bi-shield-check', title: 'Safety Always', text: 'Urgent cases come first, and emergencies are never asked to wait for a booking.' },
  { icon: 'bi-shield-lock', title: 'Privacy', text: 'Records open only for the care team of an active visit, and every view is logged.' },
  { icon: 'bi-cash-coin', title: 'Clear Fees', text: 'The consultation fee is shown before you confirm a booking.' },
];
