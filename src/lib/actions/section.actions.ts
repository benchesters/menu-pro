
'use server';

import { revalidatePath } from 'next/cache';
import clientPromise from '../mongodb';
import { unstable_noStore as noStore } from 'next/cache';
import { translateText } from '@/ai/flows/translate-text-flow';

export async function updateSectionVisibilityAction(
  restaurantId: number,
  sectionName: string,
  visible: boolean,
  reason?: string,
  notes?: string
) {
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const updateOperation: { [key: string]: any } = {};
    const setPayload: { [key: string]: any } = {
      'menu.menu_sections.$.visible': visible,
    };

    if (!visible && reason) {
      setPayload['menu.menu_sections.$.hide_reason'] = {
        reason,
        notes: notes || '',
        timestamp: new Date().toISOString(),
      };
      updateOperation['$set'] = setPayload;
    } else if (visible) {
      updateOperation['$set'] = setPayload;
      updateOperation['$unset'] = { 'menu.menu_sections.$.hide_reason': '' };
    } else {
      updateOperation['$set'] = setPayload;
    }

    const result = await db
      .collection('restaurants')
      .updateOne(
        { id: restaurantId, 'menu.menu_sections.name': sectionName },
        updateOperation
      );

    if (result.matchedCount === 0) {
      const newSectionData: any = { name: sectionName, visible: visible };
      if (!visible && reason) {
        newSectionData.hide_reason = {
          reason: reason,
          notes: notes || '',
          timestamp: new Date().toISOString(),
        };
      }
      await db
        .collection('restaurants')
        .updateOne(
          { id: restaurantId },
          { $addToSet: { 'menu.menu_sections': newSectionData } }
        );
    }

    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error('Failed to update section visibility:', e);
    return { error: 'Database operation failed.' };
  }
}

export async function translateAllSectionsAction(
  restaurantId: number,
  options?: { sections?: string[] }
) {
  noStore();
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db.collection('restaurants').findOne(
      { id: restaurantId },
      { projection: { 'menu.menu_sections': 1 } }
    );
    if (!restaurant || !restaurant.menu?.menu_sections) {
      return { error: 'Restaurant or sections not found.' };
    }

    const allSections = restaurant.menu.menu_sections;
    let sectionsToTranslate;
    let conflicts: { name: string; current_th: string }[] = [];

    if (options?.sections) {
      sectionsToTranslate = allSections.filter((s) =>
        options.sections!.includes(s.name)
      );
    } else {
      conflicts = allSections
        .filter((s) => s.name_th)
        .map((s) => ({ name: s.name, current_th: s.name_th }));
      if (conflicts.length > 0) {
        return { conflicts };
      }
      sectionsToTranslate = allSections.filter((s) => !s.name_th);
    }

    if (sectionsToTranslate.length === 0) {
      if (options?.sections)
        return { message: 'Selected sections already have translations.' };
      return { translatedCount: 0 };
    }

    const originalSectionsForUndo = JSON.parse(
      JSON.stringify(sectionsToTranslate)
    );

    const namesToTranslate = sectionsToTranslate.map((s) => s.name);
    const result = await translateText({
      texts: namesToTranslate,
      targetLanguage: 'Thai',
    });

    if (
      !result.translations ||
      result.translations.length !== namesToTranslate.length
    ) {
      return { error: 'AI translation failed.' };
    }

    const bulkOps = sectionsToTranslate.map((section, index) => ({
      updateOne: {
        filter: { id: restaurantId, 'menu.menu_sections.name': section.name },
        update: { $set: { 'menu.menu_sections.$.name_th': result.translations[index] } },
      },
    }));

    await db.collection('restaurants').bulkWrite(bulkOps);

    revalidatePath('/');
    return {
      translatedCount: sectionsToTranslate.length,
      overwrittenCount: options?.sections?.length || 0,
      originalSections: originalSectionsForUndo,
    };
  } catch (e: any) {
    return { error: e.message };
  }
}

export async function restoreAllSectionTranslationsAction(
  restaurantId: number,
  originalSections: any[]
) {
  if (!originalSections || originalSections.length === 0) {
    return { error: 'No sections to restore.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const bulkOps = originalSections.map((section) => ({
      updateOne: {
        filter: { id: restaurantId, 'menu.menu_sections.name': section.name },
        update: { $set: { 'menu.menu_sections.$.name_th': section.name_th } },
      },
    }));

    await db.collection('restaurants').bulkWrite(bulkOps);

    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to restore section translations.' };
  }
}
