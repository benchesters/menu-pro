
'use client';
import { useState, useTransition, memo } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { Settings, Eye, Languages, Loader2 } from 'lucide-react';
import type { MenuCategory } from '@/lib/types';
import { updateSectionVisibilityAction, translateAllSectionsAction, restoreAllSectionTranslationsAction } from '@/lib/actions';
import { cn } from '@/lib/utils';
import { HideSectionDialog } from './HideSectionDialog';
import type { Language } from '@/hooks/use-language';
import { useTranslations } from '@/hooks/use-translations';
import { useRouter } from 'next/navigation';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface SectionManagementProps {
    sections: MenuCategory[];
    activeSectionId: string;
    onSectionSelect: (sectionId: string) => void;
    restaurantId: number;
    language: Language;
    isSearching?: boolean;
    viewAllId: string;
}

export const SectionManagement = memo(({ sections, activeSectionId, onSectionSelect, restaurantId, language, isSearching = false, viewAllId }: SectionManagementProps) => {
    const router = useRouter();
    const [mode, setMode] = useState<'list' | 'visibility'>('list');
    const [hidingSection, setHidingSection] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();
    const [isTranslating, startTranslateTransition] = useTransition();
    const { toast } = useToast();
    const { setUndoAction } = useUndo();
    const { t } = useTranslations();
    const [sectionsInConflict, setSectionsInConflict] = useState<MenuCategory[] | null>(null);
    
    const handleVisibilityChange = (sectionName: string, visible: boolean, reason?: string, notes?: string) => {
        const oldVisibility = !visible;
        startTransition(async () => {
            const result = await updateSectionVisibilityAction(restaurantId, sectionName, visible, reason, notes);
            if (result?.error) {
                toast({
                    variant: 'destructive',
                    title: 'Error updating visibility',
                    description: result.error,
                });
            } else {
                setUndoAction({
                    description: `Set section "${sectionName}" to ${visible ? 'visible' : 'hidden'}`,
                    execute: async () => {
                        await updateSectionVisibilityAction(restaurantId, sectionName, oldVisibility);
                    }
                });
                setHidingSection(null);
            }
        });
    };

    const onSwitchChange = (sectionName: string, checked: boolean) => {
        if (checked) {
            handleVisibilityChange(sectionName, true);
        } else {
            setHidingSection(sectionName);
        }
    };
    
    const handleTranslateSections = (overwriteNames?: string[]) => {
        startTranslateTransition(async () => {
            const result = await translateAllSectionsAction(restaurantId, { overwriteNames });
            
            if (result.error) {
                toast({ variant: 'destructive', title: 'Translation Failed', description: result.error });
                return;
            }

            if (result.translatedCount && result.translatedCount > 0) {
                 toast({ title: 'Translation Complete', description: `Successfully translated ${result.translatedCount} sections.` });
                 if (result.originalSections) {
                    setUndoAction({
                        description: `Translated ${result.translatedCount} sections.`,
                        execute: async () => {
                           await restoreAllSectionTranslationsAction(restaurantId, result.originalSections!);
                           router.refresh();
                        }
                    });
                }
            }
            
            if (result.conflicts && result.conflicts.length > 0) {
                setSectionsInConflict(result.conflicts);
            } else if (!overwriteNames) {
                // If no conflicts and it was not an overwrite call, check if anything was done at all.
                if ((result.translatedCount ?? 0) === 0) {
                    toast({ title: 'Nothing to Translate', description: 'All sections already have Thai translations.' });
                }
            }

            router.refresh();
        });
    }

    const handleConfirmOverwrite = () => {
        if (sectionsInConflict) {
            const namesToOverwrite = sectionsInConflict.map(s => s.name);
            handleTranslateSections(namesToOverwrite);
            setSectionsInConflict(null);
        }
    }

    return (
        <div className={cn("border rounded-lg bg-white p-4 h-full transition-opacity", isSearching && "opacity-50 pointer-events-none")}>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {mode === 'list' ? t('SECTIONS') : t('MANAGE_VISIBILITY')}
                </h3>
                 <div className="flex items-center gap-1">
                     <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleTranslateSections()} disabled={isTranslating}>
                        {isTranslating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Languages className="h-4 w-4" />}
                    </Button>
                    <Button variant={mode === 'visibility' ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7" onClick={() => setMode(prev => prev === 'list' ? 'visibility' : 'list')}>
                        <Eye className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" disabled>
                        <Settings className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            {mode === 'visibility' ? (
                 <ul className="space-y-1">
                    {sections.map((section) => (
                        <li key={section.id} className="p-2 rounded-md hover:bg-muted/50">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Eye className="h-4 w-4 text-muted-foreground" />
                                    <div className="flex flex-col">
                                        {language === 'en' && <span className="text-sm font-medium">{section.name}</span>}
                                        {language === 'th' && <span className="text-sm font-medium">{section.name_th || section.name}</span>}
                                        {language === 'both' && <>
                                            <span className="text-sm font-medium">{section.name}</span>
                                            {section.name_th && <span className="text-sm font-medium">{section.name_th}</span>}
                                        </>}
                                    </div>
                                    <span className="text-xs text-muted-foreground">({section.products.length})</span>
                                </div>
                                <div className='flex items-center gap-2'>
                                    <div className="flex flex-col items-end">
                                        <span className={cn("text-xs font-bold", section.visible ? 'text-green-600' : 'text-red-600')}>
                                            {section.visible ? t('VISIBLE') : t('HIDDEN')}
                                        </span>
                                    </div>
                                    <Switch
                                        checked={section.visible}
                                        onCheckedChange={(checked) => onSwitchChange(section.name, checked)}
                                        disabled={isPending}
                                        aria-label={`Toggle visibility for ${section.name}`}
                                    />
                                </div>
                            </div>
                        </li>
                    ))}
                 </ul>
            ) : (
                <ul className="space-y-1">
                    <li>
                        <Button
                            variant="ghost"
                            className={cn('w-full justify-start pl-2 font-normal h-auto py-2', activeSectionId === viewAllId && !isSearching && 'bg-blue-100 text-primary hover:bg-blue-100')}
                            onClick={() => onSectionSelect(viewAllId)}
                        >
                            <div className="flex-1 text-left min-w-0 text-sm">{t('VIEW_ALL')}</div>
                        </Button>
                    </li>
                    {sections.map((section) => {
                        const isActive = activeSectionId === section.id && !isSearching;
                        return (
                            <li key={section.id}>
                            <Button
                                    variant="ghost"
                                    className={cn('w-full justify-start pl-2 font-normal h-auto py-2', isActive && 'bg-blue-100 text-primary hover:bg-blue-100')}
                                    onClick={() => onSectionSelect(section.id)}
                                >
                                    <span className={cn('h-2 w-2 rounded-full mr-3 self-center', section.visible ? 'bg-green-500' : 'bg-red-500')}></span>
                                    <div className="flex-1 text-left min-w-0">
                                        {language === 'en' && <div className={cn('text-sm whitespace-normal', !section.visible && 'line-through')}>{section.name}</div>}
                                        {language === 'th' && <div className={cn('text-sm whitespace-normal', !section.visible && 'line-through')}>{section.name_th || section.name}</div>}
                                        {language === 'both' && <>
                                            <div className={cn('text-sm whitespace-normal', !section.visible && 'line-through')}>{section.name}</div>
                                            {section.name_th && <div className={cn('text-sm whitespace-normal', !section.visible && 'line-through')}>{section.name_th}</div>}
                                        </>}
                                    </div>
                                    <span className="text-muted-foreground text-xs self-center">{section.products.length}</span>
                                </Button>
                            </li>
                        )
                    })}
                </ul>
            )}
            {hidingSection && (
                <HideSectionDialog
                    isOpen={!!hidingSection}
                    onOpenChange={() => setHidingSection(null)}
                    sectionName={hidingSection}
                    onConfirm={(reason, notes) => handleVisibilityChange(hidingSection, false, reason, notes)}
                    isPending={isPending}
                />
            )}
             <AlertDialog open={!!sectionsInConflict} onOpenChange={(open) => !open && setSectionsInConflict(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Overwrite Existing Translations?</AlertDialogTitle>
                        <AlertDialogDescription>
                            The following sections already have Thai translations. Do you want to overwrite them with new AI translations?
                            <ul className="mt-2 list-disc list-inside bg-muted p-2 rounded-md max-h-40 overflow-y-auto">
                                {sectionsInConflict?.map(s => <li key={s.id}>{s.name}</li>)}
                            </ul>
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setSectionsInConflict(null)}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className={buttonVariants({ variant: "destructive" })}
                            onClick={handleConfirmOverwrite}
                            disabled={isTranslating}
                        >
                            {isTranslating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Overwrite
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    )
});

SectionManagement.displayName = 'SectionManagement';
