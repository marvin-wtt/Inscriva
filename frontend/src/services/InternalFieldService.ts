import type {
  InternalField,
  InternalFieldCreateData,
  InternalFieldUpdateData,
} from '@inscriva/common/entities';
import { api } from '@/services/api';

export function useInternalFieldService() {
  async function fetchInternalFields(
    eventId: string,
  ): Promise<InternalField[]> {
    const response = await api.get(`events/${eventId}/internal-fields/`);

    return response?.data?.data;
  }

  async function createInternalField(
    eventId: string,
    data: InternalFieldCreateData,
  ): Promise<InternalField> {
    const response = await api.post(`events/${eventId}/internal-fields/`, data);

    return response?.data?.data;
  }

  async function updateInternalField(
    eventId: string,
    fieldId: string,
    data: InternalFieldUpdateData,
  ): Promise<InternalField> {
    const response = await api.patch(
      `events/${eventId}/internal-fields/${fieldId}/`,
      data,
    );

    return response?.data?.data;
  }

  async function deleteInternalField(
    eventId: string,
    fieldId: string,
  ): Promise<void> {
    await api.delete(`events/${eventId}/internal-fields/${fieldId}/`);
  }

  return {
    fetchInternalFields,
    createInternalField,
    updateInternalField,
    deleteInternalField,
  };
}
