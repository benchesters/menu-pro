
'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import clientPromise from '../mongodb';
import type { ToppingOption, ToppingGroup } from '../types';
import { translateText } from '@/ai/flows/translate-text-flow';
import { unstable_noStore as noStore } from 'next/cache';
import { ObjectId } from 'mongodb';

const UpdateChoiceGroupSchema = z.object({
  name: z.string().optional(),
  name_th: z.string().optional(),
  description: z.string().optional(),
  description_th: z.string().optional(),
  quantity_minimum: z.coerce.number().optional(),
  quantity_maximum: z.coerce.number().optional(),
});

export async function updateChoiceGroupAction(
  restaurantId: number,
  groupId: number,
  data: z.infer<typeof UpdateChoiceGroupSchema>
) {
  const validatedFields = UpdateChoiceGroupSchema.safeParse(data);
  if (!validatedFields.success) {
    return { error: 'Invalid data.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const updateFields: { [key: string]: any } = {};
    for (const [key, value] of Object.entries(validatedFields.data)) {
      if (value !== undefined) {
        updateFields[`menu.toppings.${groupId}.${key}`] = value;
      }
    }

    if (Object.keys(updateFields).length === 0) {
      return { success: true };
    }

    await db
      .collection('restaurants')
      .updateOne({ id: restaurantId }, { $set: updateFields });

    revalidatePath('/choice-groups');
    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to update choice group.' };
  }
}

const UpdateChoiceGroupOptionSchema = z.object({
  name: z.string().optional(),
  name_th: z.string().optional(),
  price: z.coerce.number().optional(),
});


export async function updateChoiceGroupOptionAction(
  restaurantId: number,
  groupId: number,
  optionId: number,
  data: Partial<ToppingOption>
) {
  const validatedFields = UpdateChoiceGroupOptionSchema.safeParse(data);
  if (!validatedFields.success) {
    return { error: 'Invalid data.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const updateFields: { [key: string]: any } = {};
    for (const [key, value] of Object.entries(validatedFields.data)) {
      if (value !== undefined) {
        updateFields[`menu.toppings.${groupId}.options.$[opt].${key}`] = value;
      }
    }

    if (Object.keys(updateFields).length === 0) {
      return { success: true };
    }

    const result = await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $set: updateFields },
      { arrayFilters: [{ 'opt.id': optionId }] }
    );

    if (result.modifiedCount === 0) {
      console.warn(
        `Option ${optionId} in group ${groupId} for restaurant ${restaurantId} not updated. It might not exist or data was identical.`
      );
    }

    revalidatePath('/choice-groups');
    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to update choice group option.' };
  }
}

export async function deleteChoiceGroupOptionAction(
  restaurantId: number,
  groupId: number,
  optionId: number
) {
  if (!restaurantId || !groupId || !optionId) {
    return { error: 'Invalid IDs provided.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db
      .collection('restaurants')
      .findOne({ id: restaurantId }, { projection: { [`menu.toppings.${groupId}`]: 1 } });
    if (!restaurant || !restaurant.menu?.toppings?.[groupId]) {
      return { error: 'Group not found.' };
    }

    const group = restaurant.menu.toppings[groupId];
    if (group.options?.length <= 1) {
      return { error: 'Cannot delete the last option from a choice group.' };
    }

    const optionToDelete = group.options.find((opt: any) => opt.id === optionId);
    if (!optionToDelete) {
      return { error: 'Option not found to delete.' };
    }

    const result = await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $pull: { [`menu.toppings.${groupId}.options`]: { id: optionId } } }
    );

    if (result.modifiedCount === 0) {
      console.warn(
        `Option ${optionId} in group ${groupId} for restaurant ${restaurantId} not deleted. It might not exist.`
      );
    }

    revalidatePath('/choice-groups');
    revalidatePath('/');
    return { success: true, deletedOption: optionToDelete };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to delete choice group option.' };
  }
}

const ToppingOptionSchema = z.object({
  id: z.number(),
  product_id: z.number(),
  name: z.string(),
  name_th: z.string(),
  description: z.string(),
  description_th: z.string(),
  price: z.number(),
});

export async function addChoiceGroupOptionAction(
  restaurantId: number,
  groupId: number,
  optionData: ToppingOption
) {
  const validatedFields = ToppingOptionSchema.safeParse(optionData);
  if (!validatedFields.success) {
    return { error: 'Invalid option data for restore.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $push: { [`menu.toppings.${groupId}.options`]: validatedFields.data } }
    );
    revalidatePath('/choice-groups');
    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to restore choice group option.' };
  }
}

const ChoiceOptionInputSchema = z.object({
  id: z.number().optional(),
  name: z.string().min(1, 'Option name cannot be empty.'),
  name_th: z.string().optional().default(''),
  price: z.coerce.number().refine(val => !isNaN(val) && val >= 0, { message: 'Price must be a positive number.' }),
});

const ChoiceGroupFormSchema = z
  .object({
    id: z.number().optional(), // For edit mode
    name: z.string().min(1, 'Name is required.'),
    name_th: z.string().optional().default(''),
    description: z.string().optional().default(''),
    description_th: z.string().optional().default(''),
    isRequired: z.boolean().default(false),
    quantity_minimum: z.coerce.number().refine(val => !isNaN(val) && val >= 0, { message: 'Must be 0 or more.' }),
    quantity_maximum: z.coerce.number().refine(val => !isNaN(val) && val >= 0, { message: 'Must be 0 or more.' }),
    options: z
      .array(ChoiceOptionInputSchema)
      .min(1, 'At least one option is required.'),
  })
  .refine(
    (data) =>
      data.quantity_maximum === 0 ||
      data.quantity_maximum >= data.quantity_minimum,
    {
      message: 'Max choices must be >= min choices (or 0 for unlimited).',
      path: ['quantity_maximum'],
    }
  );

export async function saveChoiceGroupAction(
  restaurantId: number,
  data: z.infer<typeof ChoiceGroupFormSchema>
) {
  const validatedFields = ChoiceGroupFormSchema.safeParse(data);
  if (!validatedFields.success) {
    return { error: 'Invalid data.', details: validatedFields.error.flatten() };
  }

  const { id, isRequired, ...groupData } = validatedFields.data;
  const isEditMode = id !== undefined;

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const groupId = isEditMode ? id : Math.floor(1000 + Math.random() * 900000);

    const newOptions = groupData.options.map((opt) => ({
      id: opt.id ?? Math.floor(Math.random() * 1000000000),
      product_id: 0,
      name: opt.name,
      name_th: opt.name_th || '',
      description: '',
      description_th: '',
      price: opt.price,
    }));

    const newGroupPayload = {
      id: groupId,
      name: groupData.name,
      name_th: groupData.name_th,
      description: groupData.description,
      description_th: groupData.description_th,
      quantity_minimum: isRequired ? 1 : groupData.quantity_minimum,
      quantity_maximum: isRequired ? 1 : groupData.quantity_maximum,
      options: newOptions,
    };

    await db
      .collection('restaurants')
      .updateOne(
        { id: restaurantId },
        { $set: { [`menu.toppings.${groupId}`]: newGroupPayload } }
      );

    revalidatePath('/');
    return { success: true, newId: groupId };
  } catch (e) {
    console.error(e);
    return { error: `Failed to ${isEditMode ? 'update' : 'create'} choice group.` };
  }
}

export async function deleteChoiceGroupAction(
  restaurantId: number,
  groupId: number
) {
  if (!groupId) {
    return { error: 'Invalid Group ID.' };
  }
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $set: { [`menu.toppings.${groupId}.deletedAt`]: new Date().toISOString() } }
    );

    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to delete choice group.' };
  }
}

export async function restoreChoiceGroupAction(
  restaurantId: number,
  groupId: number
) {
  if (!groupId) {
    return { error: 'Invalid Group ID.' };
  }
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db
      .collection('restaurants')
      .findOne({ id: restaurantId }, { projection: { 'menu.toppings': 1 } });
    if (!restaurant) {
      return { error: 'Restaurant not found.' };
    }

    const groupToRestore = Object.values(restaurant.menu.toppings || {}).find(
      (g: any) => g.id === groupId
    );
    if (!groupToRestore) {
      return { error: 'Group to restore not found.' };
    }

    const conflict = Object.values(restaurant.menu.toppings || {}).find(
      (g: any) =>
        !g.deletedAt && g.name === (groupToRestore as any).name
    );
    if (conflict) {
      return {
        error: `Cannot restore "${(groupToRestore as any).name}". An active group with this name already exists.`,
      };
    }

    await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $unset: { [`menu.toppings.${groupId}.deletedAt`]: '' } }
    );

    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to restore choice group.' };
  }
}

export async function permanentlyDeleteChoiceGroupAction(
  restaurantId: number,
  groupId: number
) {
  if (!groupId) {
    return { error: 'Invalid Group ID.' };
  }
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $unset: { [`menu.toppings.${groupId}`]: '' } }
    );

    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to permanently delete choice group.' };
  }
}

export async function bulkPermanentlyDeleteChoiceGroupsAction(restaurantId: number, groupIds: number[]) {
    if (!groupIds || groupIds.length === 0) {
        return { error: 'No groups selected for deletion.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');

        const unsetPayload: { [key: string]: string } = {};
        for (const groupId of groupIds) {
            unsetPayload[`menu.toppings.${groupId}`] = '';
        }

        const result = await db.collection('restaurants').updateOne({ id: restaurantId }, { $unset: unsetPayload });

        revalidatePath('/trash');
        return { success: true, count: groupIds.length }; // Note: modifiedCount might not be accurate for $unset on nested objects
    } catch (e: any) {
        console.error('Failed to bulk delete choice groups:', e);
        return { error: 'A server error occurred during bulk deletion.' };
    }
}

export async function permanentlyDeleteAllGroupsAction(restaurantId: number) {
     try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        
        const restaurant = await db.collection('restaurants').findOne({ id: restaurantId }, { projection: { 'menu.toppings': 1 } });
        if (!restaurant || !restaurant.menu?.toppings) {
            return { success: true, count: 0 };
        }

        const unsetPayload: { [key: string]: string } = {};
        let deletedCount = 0;
        for (const key in restaurant.menu.toppings) {
            if (restaurant.menu.toppings[key].deletedAt) {
                unsetPayload[`menu.toppings.${key}`] = '';
                deletedCount++;
            }
        }
        
        if(deletedCount === 0) {
            return { success: true, count: 0 };
        }

        await db.collection('restaurants').updateOne({ id: restaurantId }, { $unset: unsetPayload });

        revalidatePath('/trash');
        return { success: true, count: deletedCount };
    } catch (e: any) {
        console.error('Failed to delete all choice groups:', e);
        return { error: 'A server error occurred while emptying the groups trash.' };
    }
}


export async function bulkDeleteChoiceGroupsAction(
  restaurantId: number,
  groupIds: number[]
) {
  if (!restaurantId || !groupIds || groupIds.length === 0) {
    return { error: 'Invalid IDs provided.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const updatePayload: { [key: string]: any } = {};
    const now = new Date().toISOString();
    for (const groupId of groupIds) {
      updatePayload[`menu.toppings.${groupId}.deletedAt`] = now;
    }

    const result = await db
      .collection('restaurants')
      .updateOne({ id: restaurantId }, { $set: updatePayload });

    revalidatePath('/');
    return { success: true, count: groupIds.length };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to bulk delete choice groups.' };
  }
}

export async function bulkRestoreChoiceGroupsAction(
  restaurantId: number,
  groupIds: number[]
) {
  if (!restaurantId || !groupIds || groupIds.length === 0) {
    return { error: 'Invalid IDs provided for restore.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const unsetPayload: { [key: string]: string } = {};
    for (const groupId of groupIds) {
      unsetPayload[`menu.toppings.${groupId}.deletedAt`] = '';
    }

    await db
      .collection('restaurants')
      .updateOne({ id: restaurantId }, { $unset: unsetPayload });

    revalidatePath('/');
    return { success: true, count: groupIds.length };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to bulk restore choice groups.' };
  }
}

export async function bulkDeleteChoiceGroupOptionsAction(
  restaurantId: number,
  groupId: number,
  optionIds: number[]
) {
  if (!restaurantId || !groupId || !optionIds || optionIds.length === 0) {
    return { error: 'Invalid IDs provided.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db
      .collection('restaurants')
      .findOne({ id: restaurantId }, { projection: { [`menu.toppings.${groupId}`]: 1 } });
    if (!restaurant || !restaurant.menu?.toppings?.[groupId]) {
      return { error: 'Group not found.' };
    }

    const group = restaurant.menu.toppings[groupId];
    if (group.options?.length - optionIds.length < 1) {
      return { error: 'Cannot delete all options from a choice group.' };
    }

    const optionsToDelete = group.options.filter((opt: any) =>
      optionIds.includes(opt.id)
    );
    if (optionsToDelete.length !== optionIds.length) {
      console.warn('Some options to delete were not found.');
    }

    const result = await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $pull: { [`menu.toppings.${groupId}.options`]: { id: { $in: optionIds } } } }
    );

    if (result.modifiedCount === 0) {
      console.warn(`No options were deleted. They may not have existed.`);
    }

    revalidatePath('/choice-groups');
    revalidatePath('/');
    return { success: true, count: optionsToDelete.length, deletedOptions: optionsToDelete };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to bulk delete choice group options.' };
  }
}

export async function bulkRestoreChoiceGroupOptionsAction(
  restaurantId: number,
  groupId: number,
  options: ToppingOption[]
) {
  if (!restaurantId || !groupId || !options || options.length === 0) {
    return { error: 'Invalid data for restore.' };
  }

  if (!options.every((opt) => typeof opt.id === 'number' && typeof opt.name === 'string')) {
    return { error: 'Invalid option data for restore.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $push: { [`menu.toppings.${groupId}.options`]: { $each: options } } }
    );
    revalidatePath('/choice-groups');
    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to bulk restore choice group options.' };
  }
}

export async function bulkUpdateChoiceGroupOptionPricesAction(
  restaurantId: number,
  groupId: number,
  optionIds: number[],
  adjustment: {
    type: 'increase' | 'decrease';
    valueType: 'fixed' | 'percentage';
    amount: number;
  }
) {
  if (!optionIds || optionIds.length === 0) {
    return { error: 'No options selected.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db
      .collection('restaurants')
      .findOne({ id: restaurantId }, { projection: { [`menu.toppings.${groupId}`]: 1 } });
    if (!restaurant || !restaurant.menu.toppings[groupId]) {
      return { error: 'Group not found.' };
    }

    const originalGroup = restaurant.menu.toppings[groupId];
    const originalOptions = JSON.parse(
      JSON.stringify(
        originalGroup.options.filter((opt: any) => optionIds.includes(opt.id))
      )
    );

    const updatedOptions = originalGroup.options.map((option: any) => {
      if (optionIds.includes(option.id)) {
        let newPrice = option.price;
        if (adjustment.valueType === 'fixed') {
          newPrice =
            adjustment.type === 'increase'
              ? newPrice + adjustment.amount
              : newPrice - adjustment.amount;
        } else {
          // percentage
          const multiplier =
            1 +
            (adjustment.type === 'increase'
              ? adjustment.amount / 100
              : -adjustment.amount / 100);
          newPrice *= multiplier;
        }
        return {
          ...option,
          price: Math.max(0, Math.round(newPrice * 100) / 100),
        };
      }
      return option;
    });

    await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $set: { [`menu.toppings.${groupId}.options`]: updatedOptions } }
    );

    revalidatePath('/choice-groups');
    revalidatePath('/');
    return { success: true, originalOptions };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to bulk update prices.' };
  }
}

export async function bulkRestoreChoiceGroupOptionPricesAction(
  restaurantId: number,
  groupId: number,
  originalOptions: any[]
) {
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const restaurant = await db
      .collection('restaurants')
      .findOne({ id: restaurantId }, { projection: { [`menu.toppings.${groupId}`]: 1 } });
    if (!restaurant || !restaurant.menu.toppings[groupId]) {
      return { error: 'Group not found for undo.' };
    }

    const currentOptions = restaurant.menu.toppings[groupId].options;
    const originalOptionsMap = new Map(
      originalOptions.map((opt) => [opt.id, opt])
    );

    const restoredOptions = currentOptions.map(
      (opt: any) => originalOptionsMap.get(opt.id) || opt
    );

    await db.collection('restaurants').updateOne(
      { id: restaurantId },
      { $set: { [`menu.toppings.${groupId}.options`]: restoredOptions } }
    );

    revalidatePath('/choice-groups');
    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to restore prices.' };
  }
}

export async function bulkTranslateChoiceGroupsAction(
  restaurantId: number,
  groupIds: number[],
  overwrite: boolean = false
) {
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const restaurant = await db
      .collection('restaurants')
      .findOne({ id: restaurantId }, { projection: { 'menu.toppings': 1 } });
    if (!restaurant || !restaurant.menu?.toppings) {
      return { error: 'Restaurant or choice groups not found.' };
    }

    const allGroups = Object.values(restaurant.menu.toppings);

    const groupsToProcess = allGroups.filter((group: any) =>
      groupIds.includes(group.id)
    );

    if (!overwrite) {
      const conflicts = groupsToProcess
        .filter(
          (group: any) => group.name_th || group.options.some((opt: any) => opt.name_th)
        )
        .map((group: any) => ({
          name: group.name,
          current_th: group.name_th || '(options have translation)',
        }));

      if (conflicts.length > 0) {
        return { conflicts };
      }
    }

    const originalGroupsForUndo = JSON.parse(JSON.stringify(groupsToProcess));

    const textsToTranslate = groupsToProcess.flatMap((group: any) => [
      group.name,
      group.description,
      ...group.options.map((opt: any) => opt.name),
    ]);

    const result = await translateText({
      texts: textsToTranslate,
      targetLanguage: 'Thai',
    });

    if (
      !result.translations ||
      result.translations.length !== textsToTranslate.length
    ) {
      return { error: 'AI translation failed or returned incomplete data.' };
    }

    let translationIndex = 0;
    const updatePayload: { [key: string]: any } = {};

    for (const group of groupsToProcess) {
      const translatedGroupName = result.translations[translationIndex++];
      const translatedGroupDesc = result.translations[translationIndex++];
      updatePayload[`menu.toppings.${group.id}.name_th`] = translatedGroupName;
      updatePayload[`menu.toppings.${group.id}.description_th`] = translatedGroupDesc;

      const updatedOptions = group.options.map((opt: any) => ({
        ...opt,
        name_th: result.translations[translationIndex++],
      }));
      updatePayload[`menu.toppings.${group.id}.options`] = updatedOptions;
    }

    await db
      .collection('restaurants')
      .updateOne({ id: restaurantId }, { $set: updatePayload });

    revalidatePath('/choice-groups');
    revalidatePath('/');
    return {
      success: true,
      count: groupsToProcess.length,
      originalGroups: originalGroupsForUndo,
    };
  } catch (e: any) {
    console.error(e);
    return { error: 'An unexpected error occurred during bulk translation.' };
  }
}

export async function bulkRestoreChoiceGroupTranslationsAction(
  restaurantId: number,
  originalGroups: any[]
) {
  if (!originalGroups || originalGroups.length === 0) {
    return { error: 'No groups to restore.' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');

    const updatePayload: { [key: string]: any } = {};
    for (const group of originalGroups) {
      updatePayload[`menu.toppings.${group.id}.name_th`] = group.name_th;
      updatePayload[`menu.toppings.${group.id}.description_th`] =
        group.description_th;
      updatePayload[`menu.toppings.${group.id}.options`] = group.options;
    }

    await db
      .collection('restaurants')
      .updateOne({ id: restaurantId }, { $set: updatePayload });

    revalidatePath('/choice-groups');
    revalidatePath('/');
    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'Failed to restore choice group translations.' };
  }
}

async function _importChoiceGroups(
    restaurantId: number,
    data: any[],
    options: { wipeData?: boolean; overwriteTrashed?: string[] },
    log: (message: string) => void
) {
    const { wipeData = false, overwriteTrashed = [] } = options;
    
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const restaurantsCollection = db.collection('restaurants');

    const restaurant = await restaurantsCollection.findOne({ id: restaurantId }, { projection: { 'menu.toppings': 1 } });
    if (!restaurant) {
        log('Error: Restaurant not found in database.');
        throw new Error('Restaurant not found.');
    }
    
    let toppingsToSave: { [key: string]: any } = {};
    const existingToppings = restaurant.menu?.toppings || {};
    let wipedCount = 0;
  
    if (wipeData) {
        log('Wipe option is ON. Preserving only deleted groups...');
        Object.values(existingToppings).forEach((group: any) => {
            if (group.deletedAt) {
                toppingsToSave[group.id] = group;
            }
        });
        wipedCount = Object.keys(existingToppings).length - Object.keys(toppingsToSave).length;
        log(`Marked ${wipedCount} active groups for removal.`);
    } else {
        toppingsToSave = { ...existingToppings };
    }

    const conflicts: { trashed: string[] } = { trashed: [] };
    let hasConflicts = false;
    let createdCount = 0;
    
    const existingGroupsByName = new Map(Object.values(toppingsToSave).map((g: any) => [g.name, g]));

    // Correctly group rows by group_name first
    const groupsMap = new Map<string, any[]>();
    for (const row of data) {
        if (!row || !row.group_name) continue;
        if (!groupsMap.has(row.group_name)) {
            groupsMap.set(row.group_name, []);
        }
        groupsMap.get(row.group_name)!.push(row);
    }
    
    for (const [groupName, rows] of groupsMap.entries()) {
        const firstRow = rows[0];
        const existingGroup = existingGroupsByName.get(groupName);
    
        if (existingGroup && existingGroup.deletedAt && !overwriteTrashed.includes(groupName)) {
            conflicts.trashed.push(groupName);
            hasConflicts = true;
            log(`Conflict: Found deleted group "${groupName}". Will ask user to resolve.`);
            continue;
        }

        const groupId = (existingGroup && !wipeData) ? existingGroup.id : 
            (firstRow.group_id && firstRow.group_id.toString().trim() !== '' && !isNaN(Number(firstRow.group_id))) ? 
            Number(firstRow.group_id) : Math.floor(100000 + Math.random() * 900000);
            
        log(`Processing group: "${groupName}" with ID: ${groupId}`);
        
        const newOptions = rows.map((row: any) => {
            const optionName = row.option_name?.toString().trim();
            if (!optionName || optionName === '') {
                log(`Skipping row - empty option_name: "${row.option_name}"`);
                return null;
            }
            
            let optionPrice = 0;
            if (row.option_price !== null && row.option_price !== undefined && row.option_price !== '') {
                const parsedPrice = Number(row.option_price);
                if (!isNaN(parsedPrice)) {
                    optionPrice = parsedPrice;
                }
            }
            
            const option = {
                id: Math.floor(100000 + Math.random() * 9000000),
                product_id: 0,
                name: optionName,
                name_th: (row.option_name_th?.toString().trim()) || '',
                description: '',
                description_th: '',
                price: optionPrice,
            };
            
            log(`Created option: ${JSON.stringify(option)}`);
            return option;
        }).filter((opt): opt is ToppingOption => opt !== null);

        log(`Final options count for "${groupName}": ${newOptions.length}`);
    
        const newGroupPayload = {
            id: groupId,
            name: groupName,
            name_th: firstRow.group_name_th || '',
            description: firstRow.group_description || '',
            description_th: firstRow.group_description_th || '',
            quantity_minimum: firstRow.quantity_minimum != null && !isNaN(Number(firstRow.quantity_minimum)) ? Number(firstRow.quantity_minimum) : 1,
            quantity_maximum: firstRow.quantity_maximum != null && !isNaN(Number(firstRow.quantity_maximum)) ? Number(firstRow.quantity_maximum) : 1,
            options: newOptions,
        };
        
        if (!existingGroup || wipeData) {
            createdCount++;
        }
        
        toppingsToSave[String(groupId)] = newGroupPayload;
    }

    if (hasConflicts) {
        return { success: false, conflicts, logs: ['Import paused due to conflicts with trashed items.'] };
    }

    log('Saving changes to the database...');
    await restaurantsCollection.updateOne({ id: restaurantId }, { $set: { 'menu.toppings': toppingsToSave } });
    log('Database updated successfully.');
    
    revalidatePath('/choice-groups');
    revalidatePath('/');
    
    return { success: true, created: createdCount, wipedCount, groups: Object.values(toppingsToSave), logs: ['Import process completed.'] };
}

export async function importChoiceGroupsAction(
    restaurantId: number,
    data: any[],
    options: { wipeData?: boolean; overwriteTrashed?: string[] }
) {
    noStore();
    const logs: string[] = [];
    const log = (message: string) => {
        logs.push(message);
    };

    try {
        const result = await _importChoiceGroups(restaurantId, data, options, log);
        return { ...result, logs };
    } catch (e: any) {
        log(`Fatal Error: ${e.message}`);
        return { error: e.message, logs };
    }
}
    

    

