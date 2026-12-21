import { api } from '@/services/api';
import type {
  LegalDocumentType,
  LegalDocumentVersion,
  Translatable,
} from '@inscriva/common/entities';

export function useLegalService() {
  /** The current version of every published document. */
  async function fetchCurrentDocuments(): Promise<LegalDocumentVersion[]> {
    const response = await api.get('legal/');

    return response?.data?.data;
  }

  async function fetchDocumentVersions(
    type: LegalDocumentType,
  ): Promise<LegalDocumentVersion[]> {
    const response = await api.get(`legal/${type}/versions/`);

    return response?.data?.data;
  }

  async function fetchDocumentVersion(
    type: LegalDocumentType,
    id: string,
  ): Promise<LegalDocumentVersion> {
    const response = await api.get(`legal/${type}/versions/${id}/`);

    return response?.data?.data;
  }

  function getDocumentPdfUrl(
    type: LegalDocumentType,
    id: string,
    locale: string,
  ): string {
    return api.getUri({
      url: `legal/${type}/versions/${id}/pdf`,
      params: { locale },
    });
  }

  async function publishDocument(
    type: LegalDocumentType,
    content: Translatable | null,
  ): Promise<LegalDocumentVersion> {
    const response = await api.post(`legal/${type}/`, { content });

    return response?.data?.data;
  }

  return {
    fetchCurrentDocuments,
    fetchDocumentVersions,
    fetchDocumentVersion,
    getDocumentPdfUrl,
    publishDocument,
  };
}
