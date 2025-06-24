
export const dynamic = 'force-dynamic';

import { TranslationsDashboard } from '@/components/translations/TranslationsDashboard';
import { translations } from '@/lib/i18n';

export default async function TranslationsPage() {
  // Directly import translations. They will be up-to-date on each request due to dynamic rendering.
  const plainTranslations = JSON.parse(JSON.stringify(translations));

  return (
    <div className="p-4 wide:p-6 bg-white wide:bg-transparent">
      <TranslationsDashboard initialTranslations={plainTranslations} />
    </div>
  );
}
