/**
 * Whether a SurveyJS form asks for a file anywhere: on any page, in panels,
 * or in a dynamic panel's template. Read from the JSON, so no model is built.
 */
export function formHasFileQuestion(form: unknown): boolean {
  if (Array.isArray(form)) {
    return form.some(formHasFileQuestion);
  }
  if (typeof form !== 'object' || form === null) {
    return false;
  }
  if ((form as { type?: unknown }).type === 'file') {
    return true;
  }

  return Object.values(form).some(formHasFileQuestion);
}
