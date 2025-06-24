
'use client';

import { useLanguage } from './use-language';
import { translations, TranslationKey } from '@/lib/i18n';

export function useTranslations() {
  const { language } = useLanguage();

  const t = (key: TranslationKey, substitutions?: Record<string, string | number>) => {
    // If language is 'both', we'll default to 'en' for single string returns.
    // The component should handle showing both if needed by using tFor.
    const langToUse = (language === 'both' ? 'en' : language);
    let term = translations[key]?.[langToUse] || translations[key]?.['en'];

    if (!term) {
      console.warn(`Translation key "${key}" not found.`);
      return key;
    }

    if (substitutions) {
        Object.entries(substitutions).forEach(([subKey, subValue]) => {
            term = term.replace(new RegExp(`\\{${subKey}\\}`, 'g'), String(subValue));
        });
    }

    return term;
  };
  
  const tFor = (lang: 'en' | 'th', key: TranslationKey, substitutions?: Record<string, string | number>) => {
    let term = translations[key]?.[lang] || translations[key]?.['en'];
    if (!term) {
      console.warn(`Translation key "${key}" not found for lang ${lang}.`);
      return key;
    }
     if (substitutions) {
        Object.entries(substitutions).forEach(([subKey, subValue]) => {
            term = term.replace(new RegExp(`\\{${subKey}\\}`, 'g'), String(subValue));
        });
    }
    return term;
  }

  return { t, tFor, language };
}
