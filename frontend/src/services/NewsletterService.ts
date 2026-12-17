import { api } from '@/services/api';
import type {
  Newsletter,
  NewsletterCreateData,
  NewsletterUpdateData,
  NewsletterQuery,
  CursorPaginated,
} from '@inscriva/common/entities';

export function useNewsletterService() {
  /** The newsletters the user manages. */
  async function fetchAssignedNewsletters(): Promise<Newsletter[]> {
    const response = await api.get('profile/newsletters/');
    return response?.data?.data;
  }

  /** Every newsletter. Administrators only. */
  async function fetchAllNewslettersPaginated(
    params?: NewsletterQuery,
  ): Promise<CursorPaginated<Newsletter>> {
    const response = await api.get('admin/newsletters/', { params });
    return {
      data: response?.data?.data ?? [],
      meta: response?.data?.meta,
    };
  }

  async function fetchNewsletter(id: string): Promise<Newsletter> {
    const response = await api.get(`newsletters/${id}/`);
    return response?.data?.data;
  }

  async function createNewsletter(
    data: NewsletterCreateData,
  ): Promise<Newsletter> {
    const response = await api.post('newsletters/', data);
    return response?.data?.data;
  }

  async function updateNewsletter(
    id: string,
    data: NewsletterUpdateData,
  ): Promise<Newsletter> {
    const response = await api.patch(`newsletters/${id}/`, data);
    return response?.data?.data;
  }

  async function deleteNewsletter(id: string): Promise<void> {
    await api.delete(`newsletters/${id}/`);
  }

  return {
    fetchAssignedNewsletters,
    fetchAllNewslettersPaginated,
    fetchNewsletter,
    createNewsletter,
    updateNewsletter,
    deleteNewsletter,
  };
}
