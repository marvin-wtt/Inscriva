import type { Room, Bed } from '#generated/prisma/client.js';
import type { Registration } from '#app/registration/registration.types';
import type {
  ProofRecords,
  ProofWordings,
  Registration as RegistrationData,
} from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';
import {
  customFileSlots,
  proofFileSlots,
} from '#app/registration/registration.helper';

export interface RegistrationWithBed extends Registration {
  bed?: BedWithRoom | null;
  files?: FileSlot[];
}

interface BedWithRoom extends Bed {
  room: Room;
}

interface FileSlot {
  id: string;
  field: string | null;
  originalName?: string;
}

export class RegistrationResource extends JsonResource<
  RegistrationWithBed,
  RegistrationData
> {
  transform(): RegistrationData {
    return {
      id: this.data.id,
      status: this.data.status,
      data: this.data.data,
      computedData: {
        firstName: this.data.firstName,
        lastName: this.data.lastName,
        dateOfBirth: this.data.dateOfBirth,
        gender: this.data.gender,
        address: {
          street: this.data.street,
          city: this.data.city,
          zipCode: this.data.zipCode,
          country: this.data.country,
        },
        role: this.data.role,
        emails: this.data.emails,
        phoneNumbers: this.data.phoneNumbers,
        languageSkills: this.data.languageSkills,
      },
      customData: this.data.customData ?? {},
      group: this.data.group,
      // Derived from the File rows — the single source of truth for custom
      // file slots (`field = 'custom:<slot>'`).
      customFiles: customFileSlots(this.data.files ?? []),
      locale: this.data.locale,
      // The questions kept as proof, as the person saw them.
      proofRecords: (this.data.proofRecords as ProofRecords | null) ?? null,
      // What the browser showed instead; set means flagged for review.
      displayedProofRecords:
        (this.data.displayedProofRecords as ProofWordings | null) ?? null,
      proofFiles: proofFileSlots(this.data.files ?? []),
      room: this.data.bed ? this.data.bed.room.name : null,
      // Use snake case because form keys should be snake case too
      updatedAt: this.data.updatedAt?.toISOString() ?? null,
      createdAt: this.data.createdAt.toISOString(),
    };
  }
}
