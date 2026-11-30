import { useQuery } from '@tanstack/react-query';
import { peopleKeys } from '@/shared/api/people';
import { contactsApi } from '../api/contacts.api';

export const useContacts = () => useQuery({ queryKey: peopleKeys.contacts, queryFn: contactsApi.list, staleTime: 5 * 60_000 });
