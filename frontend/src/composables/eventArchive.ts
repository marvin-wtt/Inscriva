import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import type { Event } from '@inscriva/common/entities';
import ConfirmDialog from '@/components/common/dialogs/ConfirmDialog.vue';
import { useEventsStore } from '@/stores/events-store';
import { phaseOf } from '@/utils/eventPhase';

export type ArchiveWarning = 'ongoing' | 'upcoming' | 'registrationOpen';

/**
 * Why archiving this event deserves a second thought, if it does. Archiving
 * is never refused — it only tidies the event list — but it does so for every
 * manager, so an event that is still running drops out of sight for all of
 * them.
 */
export function archiveWarningOf(event: Event): ArchiveWarning | null {
  const phase = phaseOf(event);
  if (phase !== 'ended') {
    return phase;
  }

  return event.registrationStatus === 'open' ? 'registrationOpen' : null;
}

/** Archiving and restoring an event, with the warning and an undo toast. */
export function useEventArchive() {
  const quasar = useQuasar();
  const { t } = useI18n();
  const eventsStore = useEventsStore();

  function confirm(warning: ArchiveWarning): Promise<boolean> {
    return new Promise((resolve) => {
      quasar
        .dialog({
          component: ConfirmDialog,
          componentProps: {
            title: t('eventArchive.confirm.title'),
            message: `${t(`eventArchive.confirm.reason.${warning}`)} ${t('eventArchive.confirm.message')}`,
            okLabel: t('eventArchive.action.archive'),
          },
        })
        .onOk(() => resolve(true))
        .onCancel(() => resolve(false));
    });
  }

  /** Resolves false when the user backs out of the warning. */
  async function setArchived(
    event: Event,
    archived: boolean,
  ): Promise<boolean> {
    const warning = archived ? archiveWarningOf(event) : null;
    if (warning && !(await confirm(warning))) {
      return false;
    }

    await eventsStore.setArchived(event.id, archived);
    notify(event, archived);
    return true;
  }

  // Undo skips the warning: it only reverts what was just confirmed.
  function notify(event: Event, archived: boolean) {
    quasar.notify({
      type: 'positive',
      color: 'positive',
      textColor: 'on-positive',
      position: 'top',
      message: archived
        ? t('eventArchive.notification.archived')
        : t('eventArchive.notification.unarchived'),
      actions: [
        {
          label: t('eventArchive.notification.undo'),
          color: 'on-positive',
          handler: () => {
            void eventsStore
              .setArchived(event.id, !archived)
              .then(() => notify(event, !archived))
              .catch(() => undefined);
          },
        },
      ],
    });
  }

  return { setArchived };
}
