import { useMemo } from 'react';
import type { Analysis } from '../../engine/types';
import { secondLook } from '../../engine/secondlook';
import { Section } from '../kit';
import { t } from '../../i18n';

const WHY = { requirement: 'The rules found nothing here, but it reads like a requirement.', vague: 'No vague word is on the list, but the wording may be open to two readings.' };
export function SecondLook({ a }: { a: Analysis }) {
  const found = useMemo(() => secondLook(a), [a]);
  if (!found.length) return null;
  return (
    <Section title={t('Second look')} note={t('Sentences the trained models would check again. Please review. They are suggestions only, so nothing here changes a label or a score.')}>
      <ul className="clashes">{found.map((f) => <li key={f.start}><h3>“{f.quote}”</h3><p>{t(WHY[f.kind])} {t('Model confidence: {n}%.', { n: Math.round(f.confidence * 100) })}</p></li>)}</ul>
    </Section>
  );
}
