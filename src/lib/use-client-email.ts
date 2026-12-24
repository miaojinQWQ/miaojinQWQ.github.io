import { useEffect, useState } from 'react';
import {
  assembleEmailContact,
  hasEmailContact,
  type OrderContacts,
} from './todo-utils';

/**
 * Hydrates the contact email address exclusively on the client after mount so
 * plaintext addresses never appear in SSR HTML or static build output.
 */
export function useClientEmail(contacts?: OrderContacts | null): {
  hasEmail: boolean;
  email: string;
} {
  const hasEmail = hasEmailContact(contacts);
  const [email, setEmail] = useState('');

  useEffect(() => {
    setEmail(assembleEmailContact(contacts));
  }, [contacts]);

  return { hasEmail, email };
}
