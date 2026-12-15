import { PARTICIPANT_ROLE } from '../../entities/index.js';

export function isParticipant(role: string | null | undefined): boolean {
  return !role || role === PARTICIPANT_ROLE;
}
