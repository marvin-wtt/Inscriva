import { useAuthService } from '@/services/AuthService';
import { useEventService } from '@/services/EventService';
import { useRegistrationService } from '@/services/RegistrationService';
import { useTableTemplateService } from '@/services/TableTemplateService';
import { useInternalFieldService } from '@/services/InternalFieldService';
import { useEventSettingService } from '@/services/EventSettingService';
import { useUserService } from '@/services/UserService';
import { useRoomService } from '@/services/RoomService';
import { useRoommatePreferenceService } from '@/services/RoommatePreferenceService';
import { useEventManagerService } from '@/services/EventManagerService';
import axios, { type AxiosError } from 'axios';
import { useFileService } from '@/services/FileService';
import { useFeedbackService } from '@/services/FeedbackService';
import { useCaptchaService } from '@/services/CaptchaService';
import { useProfileService } from '@/services/ProfileService';
import { useTotpService } from '@/services/TotpService';
import { useRecoveryCodeService } from '@/services/RecoveryCodeService';
import { useSessionService } from '@/services/SessionService';
import { usePasskeyService } from '@/services/PasskeyService';
import { useMessageTemplateService } from '@/services/MessageTemplateService';
import { useMessageService } from '@/services/MessageService';
import { useNewsletterService } from '@/services/NewsletterService';
import { useNewsletterManagerService } from '@/services/NewsletterManagerService';
import { useNewsletterSubscriberService } from '@/services/NewsletterSubscriberService';
import { useNewsletterMessageService } from '@/services/NewsletterMessageService';
import { useProgramItemService } from '@/services/ProgramItemService';
import { useProgramPublicService } from '@/services/ProgramPublicService';
import { useProgramPublishedDayService } from '@/services/ProgramPublishedDayService';
import { useQueueService } from '@/services/QueueService';
import { useFeaturePauseService } from '@/services/FeaturePauseService';
import { useTaskService } from '@/services/TaskService';
import { useEventNoteService } from '@/services/EventNoteService';
import { useChoreService } from '@/services/ChoreService';
import { useAdminService } from '@/services/AdminService';
import { useAdminAccessService } from '@/services/AdminAccessService';
import { useOrganizationService } from '@/services/OrganizationService';
import { useOrganizationMemberService } from '@/services/OrganizationMemberService';
import { useTranslationService } from '@/services/TranslationService';
import { useAuditService } from '@/services/AuditService';
import { useFinanceService } from '@/services/FinanceService';
import { useFundService } from '@/services/FundService';
import { usePaymentService } from '@/services/PaymentService';

export function useAPIService() {
  return {
    ...useAuthService(),
    ...useAdminService(),
    ...useAdminAccessService(),
    ...useProfileService(),
    ...useUserService(),
    ...useOrganizationService(),
    ...useOrganizationMemberService(),
    ...useEventService(),
    ...useEventManagerService(),
    ...useRegistrationService(),
    ...useTableTemplateService(),
    ...useInternalFieldService(),
    ...useEventSettingService(),
    ...useRoomService(),
    ...useRoommatePreferenceService(),
    ...useFileService(),
    ...useFeedbackService(),
    ...useCaptchaService(),
    ...useTotpService(),
    ...useRecoveryCodeService(),
    ...useSessionService(),
    ...usePasskeyService(),
    ...useMessageService(),
    ...useMessageTemplateService(),
    ...useNewsletterService(),
    ...useNewsletterManagerService(),
    ...useNewsletterSubscriberService(),
    ...useNewsletterMessageService(),
    ...useProgramItemService(),
    ...useProgramPublicService(),
    ...useProgramPublishedDayService(),
    ...useQueueService(),
    ...useFeaturePauseService(),
    ...useTaskService(),
    ...useEventNoteService(),
    ...useChoreService(),
    ...useTranslationService(),
    ...useAuditService(),
    ...useFinanceService(),
    ...useFundService(),
    ...usePaymentService(),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const isAPIServiceError = <T = any, D = any>(
  error: unknown,
): error is AxiosError<T, D> => {
  return axios.isAxiosError(error);
};

export const isNotFoundError = (error: unknown): boolean =>
  isAPIServiceError(error) && error.response?.status === 404;
