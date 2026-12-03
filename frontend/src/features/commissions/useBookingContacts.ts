import { useEffect, useState } from 'react';
import { nimbleApi, type NimbleCompanyLite, type NimblePersonLite, type NimbleSelection, type PickerItem } from '../nimble';

export function useBookingContacts(company: NimbleSelection) {
  const [allCompanies, setAllCompanies] = useState<NimbleCompanyLite[]>([]);
  const [companiesLoading, setCompaniesLoading] = useState(true);
  const [companiesUnavailable, setCompaniesUnavailable] = useState(false);
  const [companyContacts, setCompanyContacts] = useState<NimblePersonLite[]>([]);
  const [contactsLoading, setContactsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await nimbleApi.listAllCompanies();
        if (!cancelled) setAllCompanies(data);
      } catch {
        if (!cancelled) setCompaniesUnavailable(true);
      } finally {
        if (!cancelled) setCompaniesLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!company.id && !company.name) {
      setCompanyContacts([]);
      setContactsLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setContactsLoading(true);
      try {
        const data = await nimbleApi.listContactsByCompany({
          company_id: company.id, company: company.id ? null : company.name,
        });
        if (!cancelled) setCompanyContacts(data);
      } catch {
        if (!cancelled) setCompanyContacts([]);
      } finally {
        if (!cancelled) setContactsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [company.id, company.name]);

  const companyItems: PickerItem[] = allCompanies.map((c) => ({
    id: c.id, label: c.name, sublabel: [c.industry, c.url || c.domain].filter(Boolean).join(' · '),
  }));
  const contactItems: PickerItem[] = companyContacts.map((p) => ({
    id: p.id, label: p.name, sublabel: [p.title, p.email].filter(Boolean).join(' · '), email: p.email,
  }));

  return { companyItems, contactItems, companiesLoading, contactsLoading, companiesUnavailable };
}
