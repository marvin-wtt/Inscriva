import { api } from '@/services/api';
import type {
  Event,
  Newsletter,
  Organization,
  OrganizationStoreData,
  LegalAgreementAcceptData,
  LegalDocumentVersion,
  OrganizationDetails,
  OrganizationQuery,
  OrganizationReviewData,
  OrganizationUpdateData,
} from '@inscriva/common/entities';

export function useOrganizationService() {
  /** The organizations the user is a member of. */
  async function fetchAssignedOrganizations(): Promise<Organization[]> {
    const response = await api.get('profile/organizations/');

    return response?.data?.data;
  }

  /** Every organization. Administrators only. */
  async function fetchAllOrganizations(
    params?: OrganizationQuery,
  ): Promise<Organization[]> {
    const response = await api.get('admin/organizations/', { params });

    return response?.data?.data;
  }

  /** The administrators' moderation queue; cursor-paginated for `useServerTable`. */
  async function fetchAllOrganizationsPaginated(params?: OrganizationQuery) {
    const response = await api.get('admin/organizations/', { params });

    return {
      data: response?.data?.data,
      meta: response?.data?.meta,
    };
  }

  async function fetchOrganization(id: string): Promise<OrganizationDetails> {
    const response = await api.get(`organizations/${id}/`);

    return response?.data?.data;
  }

  async function createOrganization(
    data: OrganizationStoreData,
  ): Promise<OrganizationDetails> {
    const response = await api.post('organizations/', data);

    return response?.data?.data;
  }

  async function updateOrganization(
    id: string,
    data: OrganizationUpdateData,
  ): Promise<OrganizationDetails> {
    const response = await api.patch(`organizations/${id}/`, data);

    return response?.data?.data;
  }

  async function deleteOrganization(id: string): Promise<void> {
    await api.delete(`organizations/${id}/`);
  }

  /** Resubmit after a rejection. */
  async function submitOrganizationVerification(
    id: string,
  ): Promise<OrganizationDetails> {
    const response = await api.post(`organizations/${id}/verification/`);

    return response?.data?.data;
  }

  /** The moderation decision. Administrators only. */
  async function reviewOrganization(
    id: string,
    data: OrganizationReviewData,
  ): Promise<OrganizationDetails> {
    const response = await api.patch(`organizations/${id}/verification/`, data);

    return response?.data?.data;
  }

  /**
   * The organization's own events. A dedicated endpoint, because
   * `GET /admin/events` is restricted to system administrators.
   */
  async function fetchOrganizationEvents(id: string): Promise<Event[]> {
    const response = await api.get(`organizations/${id}/events/`);

    return response?.data?.data;
  }

  /**
   * The organization's own newsletters. A dedicated endpoint for the same
   * reason as the events one: `GET /profile/newsletters` only returns
   * newsletters the user manages directly.
   */
  async function fetchOrganizationNewsletters(
    id: string,
  ): Promise<Newsletter[]> {
    const response = await api.get(`organizations/${id}/newsletters/`);

    return response?.data?.data;
  }

  async function moveEventToOrganization(
    eventId: string,
    organizationId: string,
  ): Promise<Event> {
    const response = await api.patch(`events/${eventId}/organization/`, {
      organizationId,
    });

    return response?.data?.data;
  }

  async function moveNewsletterToOrganization(
    newsletterId: string,
    organizationId: string,
  ): Promise<Newsletter> {
    const response = await api.patch(
      `newsletters/${newsletterId}/organization/`,
      { organizationId },
    );

    return response?.data?.data;
  }

  async function fetchPendingAgreements(
    id: string,
  ): Promise<LegalDocumentVersion[]> {
    const response = await api.get(`organizations/${id}/agreements/`);

    return response?.data?.data;
  }

  async function acceptAgreements(
    id: string,
    data: LegalAgreementAcceptData,
  ): Promise<void> {
    await api.post(`organizations/${id}/agreements/`, data);
  }

  return {
    fetchPendingAgreements,
    acceptAgreements,
    fetchAssignedOrganizations,
    fetchAllOrganizations,
    fetchAllOrganizationsPaginated,
    fetchOrganization,
    createOrganization,
    updateOrganization,
    deleteOrganization,
    submitOrganizationVerification,
    reviewOrganization,
    fetchOrganizationEvents,
    fetchOrganizationNewsletters,
    moveEventToOrganization,
    moveNewsletterToOrganization,
  };
}
