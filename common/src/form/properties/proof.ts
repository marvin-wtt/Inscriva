import type { Base } from 'survey-core';
import type { PropertyDefinition } from './PropertyDefinition.js';
import {
  REGISTRATION_PROPERTY_CATEGORY,
  REGISTRATION_PROPERTY_CATEGORY_INDEX,
} from './category.js';
import {
  isConsent,
  KEEP_AS_PROOF_PROPERTY,
  PRIVACY_CATEGORY_PROPERTY,
  PRIVACY_CONSENT_PROPERTY,
} from './accessors.js';

const info = {
  name: `${KEEP_AS_PROOF_PROPERTY}:boolean`,
  default: false,
  onGetValue: (obj: Base) =>
    isConsent(obj) || obj.getPropertyValue(KEEP_AS_PROOF_PROPERTY) === true,
  onSerializeValue: (obj: Base) =>
    obj.getPropertyValue(KEEP_AS_PROOF_PROPERTY) === true ? true : undefined,
  // A consent is a kind of proof: unticked in the editor, it is no consent
  // either. Loading JSON (`jsonConv` set) changes nothing else.
  onSetValue: (obj: Base, value: unknown, jsonConv: unknown) => {
    obj.setPropertyValue(KEEP_AS_PROOF_PROPERTY, value === true);
    if (!jsonConv && value !== true && isConsent(obj)) {
      obj.setPropertyValue(PRIVACY_CONSENT_PROPERTY, false);
    }
  },
  // The editor's warning about sensitive answers follows the tag.
  dependsOn: [PRIVACY_CATEGORY_PROPERTY],
  category: REGISTRATION_PROPERTY_CATEGORY,
  categoryIndex: REGISTRATION_PROPERTY_CATEGORY_INDEX,
  // Above the consent, which it carries.
  visibleIndex: 4,
};

/**
 * Keeps the question's wording and answer with each registration. A consent
 * is always kept, so the editor offers _Privacy consent_ only below a kept
 * question; only what the author set is saved.
 */
export const keepAsProof: PropertyDefinition = {
  className: 'question',
  propertyInfo: info,
};

// `dependsOn` resolves on its own class only, and the consent switch is a
// boolean's.
export const keepAsProofOnBoolean: PropertyDefinition = {
  className: 'boolean',
  propertyInfo: {
    ...info,
    dependsOn: [PRIVACY_CATEGORY_PROPERTY, PRIVACY_CONSENT_PROPERTY],
  },
};
