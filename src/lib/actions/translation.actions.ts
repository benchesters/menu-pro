
'use server';

import { z } from 'zod';
import { promises as fs } from 'fs';
import path from 'path';
import { translations as defaultTranslations, TranslationKey } from '@/lib/i18n';
import { revalidatePath } from 'next/cache';

const TranslationEntrySchema = z.object({
  en: z.string(),
  th: z.string(),
});
const TranslationDictSchema = z.record(TranslationEntrySchema);
type TranslationDict = z.infer<typeof TranslationDictSchema>;

export async function saveTranslationsAction(translations: TranslationDict) {
  const validatedFields = TranslationDictSchema.safeParse(translations);
  if (!validatedFields.success) {
    return { error: 'Invalid translations format.' };
  }

  try {
    const filePath = path.join(process.cwd(), 'src', 'lib', 'translations.json');
    
    // Ensure all default keys are present
    const finalTranslations: any = { ...defaultTranslations };
    (Object.keys(validatedFields.data) as TranslationKey[]).forEach(key => {
        finalTranslations[key] = {
            en: validatedFields.data[key].en,
            th: validatedFields.data[key].th
        }
    });

    await fs.writeFile(filePath, JSON.stringify(finalTranslations, null, 2), 'utf8');
    
    revalidatePath('/translations', 'page');
    return { success: true };
  } catch (error) {
    console.error('Failed to save translations:', error);
    return { error: 'Could not write to translations file.' };
  }
}

const ImportTranslationSchema = z.object({
    key: z.string(),
    en: z.string(),
    th: z.string(),
});

export async function importTranslationsAction(data: z.infer<typeof ImportTranslationSchema>[]) {
    const validatedData = z.array(ImportTranslationSchema).safeParse(data);
    if (!validatedData.success) {
        return { error: 'Invalid import data format.' };
    }

    const newTranslations: { [key: string]: { en: string, th: string }} = {};
    for (const item of validatedData.data) {
        newTranslations[item.key] = { en: item.en, th: item.th };
    }

    return saveTranslationsAction(newTranslations);
}

