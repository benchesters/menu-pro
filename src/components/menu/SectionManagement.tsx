
'use client';
import { useState, useTransition, memo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { Settings, Eye, Languages, Loader2 } from 'lucide-react';
import type { MenuCategory } from '@/lib/types';
import { updateSectionVisibilityAction, translateAllSectionsAction, restoreAllSectionTranslationsAction } from '@/lib/actions/section.actions';
import { cn } from '@/lib/utils';
import { HideSectionDialog } from './HideSectionDialog';
import type { Language } from '@/hooks/use-language';
import { useTranslations } from '@/hooks/use-translations';
import { OverwriteConfirmDialog } from './OverwriteConfirmDialog';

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
    
    const [conflicts, setConflicts] = useState<{name: string, current_th: string}[]>([]);
    const [isConfirmingOverwrite, setIsConfirmingOverwrite] = useState(false);
    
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
    
    const handleTranslateSections = () => {
        startTranslateTransition(async () => {
            const result = await translateAllSectionsAction(restaurantId);

            if (result.error) {
                toast({ variant: 'destructive', title: 'Translation Failed', description: result.error });
                return;
            }

            if (result.translatedCount && result.translatedCount > 0) {
                toast({ title: 'Translation Complete', description: `Translated ${result.translatedCount} empty section names.` });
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
                setConflicts(result.conflicts);
                setIsConfirmingOverwrite(true);
            } else if (!result.translatedCount || result.translatedCount === 0) {
                 toast({ title: 'Nothing to Translate', description: result.message || 'All sections seem to be translated.' });
            }
            
            router.refresh();
        });
    };

    const handleConfirmOverwrite = () => {
        startTranslateTransition(async () => {
            const sectionsToOverwrite = conflicts.map(c => c.name);
            const result = await translateAllSectionsAction(restaurantId, { sections: sectionsToOverwrite });

            if (result.error) {
                toast({ variant: 'destructive', title: 'Overwrite Failed', description: result.error });
            } else {
                toast({ title: 'Overwrite Successful', description: `Successfully re-translated ${result.overwrittenCount} sections.` });
                if (result.originalSections) {
                    setUndoAction({
                        description: `Overwrote ${result.overwrittenCount} section translations.`,
                        execute: async () => {
                           await restoreAllSectionTranslationsAction(restaurantId, result.originalSections!);
                           router.refresh();
                        }
                    });
                }
            }
            
            setIsConfirmingOverwrite(false);
            setConflicts([]);
            router.refresh();
        });
    };

    return (
        <>
            <div className={cn("border rounded-lg bg-white p-4 h-full transition-opacity", isSearching && "opacity-50 pointer-events-none")}>
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        {mode === 'list' ? t('SECTIONS') : t('MANAGE_VISIBILITY')}
                    </h3>
                    <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleTranslateSections} disabled={isTranslating}>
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
                                            {(language === 'en' || language === 'both') &&
                                                <span className="text-sm font-medium">{section.name}</span>
                                            }
                                            {(language === 'th' || language === 'both') &&
                                                <div className="text-sm font-medium">
                                                    {section.name_th || (language === 'both' ? <span className="text-muted-foreground italic">(Not translated)</span> : section.name)}
                                                </div>
                                            }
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
                            const showEn = language === 'en' || language === 'both';
                            const showTh = language === 'th' || language === 'both';

                            return (
                                <li key={section.id}>
                                <Button
                                        variant="ghost"
                                        className={cn('w-full justify-start pl-2 font-normal h-auto py-2', isActive && 'bg-blue-100 text-primary hover:bg-blue-100')}
                                        onClick={() => onSectionSelect(section.id)}
                                    >
                                        <span className={cn('h-2 w-2 rounded-full mr-3 self-center', section.visible ? 'bg-green-500' : 'bg-red-500')}></span>
                                        <div className="flex-1 text-left min-w-0">
                                            {showEn &&
                                                <div className={cn('text-sm whitespace-normal', !section.visible && 'line-through')}>{section.name}</div>
                                            }
                                            {showTh &&
                                                <div className={cn('text-sm whitespace-normal', !section.visible && 'line-through')}>
                                                    {section.name_th || (language === 'both' ? <span className="text-muted-foreground italic">(Not translated)</span> : section.name)}
                                                </div>
                                            }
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
            </div>
            <OverwriteConfirmDialog
                isOpen={isConfirmingOverwrite}
                onOpenChange={setIsConfirmingOverwrite}
                conflicts={conflicts}
                onConfirm={handleConfirmOverwrite}
                isPending={isTranslating}
            />
        </>
    )
});

SectionManagement.displayName = 'SectionManagement';
