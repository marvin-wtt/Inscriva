import type { Prisma } from '#generated/prisma/client.js';
import { choiceListFields } from '@inscriva/common/form';

/**
 * The variable picker inserted the first entry of a question with several
 * choices (`registration.data.tags.[0]`). A mail prints such an answer as one
 * text, so only its first letter was sent. Now the whole answer is.
 */
export function withWholeChoiceAnswers(source: string, form: object): string {
  return choiceListFields(form).reduce((text, field) => {
    const path = `registration.data.${field.replaceAll('.*', '.[0]')}`;
    return text.replaceAll(path, path.slice(0, -'.[0]'.length));
  }, source);
}

export async function up(tx: Prisma.TransactionClient): Promise<void> {
  const templates = await tx.messageTemplate.findMany({
    where: {
      OR: [{ subject: { contains: '.[0]' } }, { body: { contains: '.[0]' } }],
    },
    select: {
      id: true,
      subject: true,
      body: true,
      event: { select: { form: true } },
    },
  });

  for (const { id, subject, body, event } of templates) {
    const data = {
      subject: withWholeChoiceAnswers(subject, event.form),
      body: withWholeChoiceAnswers(body, event.form),
    };
    if (data.subject !== subject || data.body !== body) {
      await tx.messageTemplate.update({ where: { id }, data });
    }
  }
}
