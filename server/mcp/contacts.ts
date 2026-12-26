import { Contact } from './types.js';

export const DEFAULT_CONTACTS: Contact[] = [
  {
    id: 'c-priya',
    name: 'Priya Sharma',
    role: 'Engineering Manager',
    department: 'Platform Engineering',
    email: 'priya.sharma@qelvara.io',
    phone: '+91 98765 41021',
    instagram: '@priyasharma.dev',
  },
  {
    id: 'c-arjun',
    name: 'Arjun Nair',
    role: 'Product Designer',
    department: 'Design Systems',
    email: 'arjun.nair@qelvara.io',
    phone: '+91 98112 73840',
    instagram: '@arjun.designs',
  },
  {
    id: 'c-rohan',
    name: 'Rohan Mehta',
    role: 'Growth Lead',
    department: 'Marketing',
    email: 'rohan.mehta@qelvara.io',
    phone: '+91 99201 55412',
    instagram: '@rohanmehta.hq',
  },
  {
    id: 'c-ananya',
    name: 'Ananya Verma',
    role: 'People Operations Partner',
    department: 'HR & Talent',
    email: 'ananya.verma@qelvara.io',
    phone: '+91 97400 88219',
    instagram: '@ananyaverma',
  },
  {
    id: 'c-kabir',
    name: 'Kabir Rao',
    role: 'IT Security Engineer',
    department: 'IT Helpdesk',
    email: 'kabir.rao@qelvara.io',
    phone: '+91 96500 31904',
    instagram: '@kabirrao.sec',
  },
  {
    id: 'c-meera',
    name: 'Meera Iyer',
    role: 'Staff Backend Engineer',
    department: 'Core AI',
    email: 'meera.iyer@qelvara.io',
    phone: '+91 98450 22715',
    instagram: '@meera.codes',
  },
];

export function matchContact(contacts: Contact[], query: string): Contact | null {
  const q = query.trim().toLowerCase().replace(/^@/, '');
  if (!q) return null;

  const exact = contacts.find(
    (c) =>
      c.name.toLowerCase() === q ||
      c.email.toLowerCase() === q ||
      c.instagram.toLowerCase().replace(/^@/, '') === q ||
      c.phone.replace(/\s+/g, '') === q.replace(/\s+/g, '')
  );
  if (exact) return exact;

  const firstName = contacts.find((c) => c.name.toLowerCase().split(/\s+/)[0] === q);
  if (firstName) return firstName;

  const partial = contacts.find(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.instagram.toLowerCase().includes(q)
  );
  return partial ?? null;
}
