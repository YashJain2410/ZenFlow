import { accountStorageKey, readStored, writeStored } from '../lib/accountStorage';

export interface EmergencyContact {
  name: string;
  phone: string;
}

export function dialablePhone(phone: string) {
  const value = phone.trim().replace(/[().\s-]/g, '');
  return /^\+?[0-9]{3,15}$/.test(value) ? value : '';
}

export function readContacts(accountId: string): EmergencyContact[] {
  const contacts = readStored<EmergencyContact[]>(accountStorageKey(accountId, 'sos-contacts'), []);
  if (!Array.isArray(contacts)) return [];
  return contacts.filter(contact =>
    typeof contact?.name === 'string' && typeof contact.phone === 'string' && dialablePhone(contact.phone)
  );
}

export function saveContacts(accountId: string, contacts: EmergencyContact[]) {
  const cleaned = contacts
    .map(({ name, phone }) => ({ name: name.trim(), phone: phone.trim() }))
    .filter(({ name, phone }) => name || phone);
  if (cleaned.some(({ name, phone }) => !name || !dialablePhone(phone))) {
    throw new Error('Enter a name and a valid phone number for each contact.');
  }
  writeStored(accountStorageKey(accountId, 'sos-contacts'), cleaned);
  return cleaned;
}

export function readCrisisAudio(accountId: string) {
  return readStored(accountStorageKey(accountId, 'crisis-audio'), false);
}

export function saveCrisisAudio(accountId: string, enabled: boolean) {
  writeStored(accountStorageKey(accountId, 'crisis-audio'), enabled);
}
