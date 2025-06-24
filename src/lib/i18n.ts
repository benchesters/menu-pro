
import type { Language } from '@/hooks/use-language';
import translationsData from './translations.json';

export type TranslationKey = keyof typeof translationsData;
export type TranslationDict = typeof translationsData;

export const translations: TranslationDict = translationsData;
