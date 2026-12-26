import { Contact } from './types.js';

export function matchContact(contacts: Contact[], query: string): Contact | null {
  const q = query.trim().toLowerCase().replace(/^@/, '');
  if (!q) return null;

  const exact = contacts.find(
    (c) =>
      c.name.toLowerCase() === q ||
      (c.email && c.email.toLowerCase() === q) ||
      (c.instagram && c.instagram.toLowerCase().replace(/^@/, '') === q) ||
      (c.phone && c.phone.replace(/\s+/g, '') === q.replace(/\s+/g, ''))
  );
  if (exact) return exact;

  const firstName = contacts.find((c) => c.name.toLowerCase().split(/\s+/)[0] === q);
  if (firstName) return firstName;

  const partial = contacts.find(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      (c.email && c.email.toLowerCase().includes(q)) ||
      (c.instagram && c.instagram.toLowerCase().includes(q))
  );
  return partial ?? null;
}
