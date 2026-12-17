import { defineStore } from 'pinia';
import { isNotFoundError, useAPIService } from '@/services/APIService';
import { useProfileStore } from '@/stores/profile-store';
import { useCollection } from '@/composables/resource';
import { removeById, replaceById, upsertById } from '@/utils/collection';
import type {
  Newsletter,
  NewsletterCreateData,
  NewsletterUpdateData,
} from '@inscriva/common/entities';

/** The newsletters the signed-in user manages. */
export const useNewsletterStore = defineStore('newsletter', () => {
  const api = useAPIService();
  const profileStore = useProfileStore();
  const newsletters = useCollection<Newsletter>({
    name: 'newsletter',
    fetch: () => api.fetchAssignedNewsletters(),
  });

  function fetchData() {
    return newsletters.load();
  }

  // Adds a newsletter the list doesn't hold (e.g. opened by link). Resolves
  // `false` only when none has this id; its page reports other failures
  // through the manager/subscriber/message stores.
  async function fetchById(id: string): Promise<boolean> {
    await newsletters.load();
    if (newsletters.data.value?.some((n) => n.id === id)) {
      return true;
    }
    let newsletter: Newsletter;
    try {
      newsletter = await api.fetchNewsletter(id);
    } catch (err: unknown) {
      return !isNotFoundError(err);
    }
    if (newsletters.data.value) {
      newsletters.update((list) => upsertById(list, newsletter));
    } else {
      // The list failed to load: show this one and fetch the list next time.
      newsletters.seed([newsletter]);
      newsletters.invalidate();
    }
    return true;
  }

  async function createData(createData: NewsletterCreateData): Promise<void> {
    await newsletters.mutate('create', () => api.createNewsletter(createData), {
      feedback: 'progress',
      apply: upsertById,
    });
  }

  async function updateData(
    id: string,
    updateData: NewsletterUpdateData,
  ): Promise<void> {
    await newsletters.mutate(
      'update',
      () => api.updateNewsletter(id, updateData),
      { feedback: 'progress', apply: replaceById },
    );
  }

  async function deleteData(id: string): Promise<void> {
    await newsletters.mutate('delete', () => api.deleteNewsletter(id), {
      feedback: 'progress',
      apply: (list) => removeById(list, id),
    });
    await profileStore.fetchProfile();
  }

  return {
    data: newsletters.data,
    isLoading: newsletters.isLoading,
    error: newsletters.error,
    reset: newsletters.reset,
    invalidate: newsletters.invalidate,
    fetchData,
    fetchById,
    createData,
    updateData,
    deleteData,
  };
});
