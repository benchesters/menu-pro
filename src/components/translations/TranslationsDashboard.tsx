
'use client';

import { useState, useTransition, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { saveTranslationsAction } from '@/lib/actions/translation.actions';
import { Loader2, Search, Languages } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { TranslationKey, TranslationDict } from '@/lib/i18n';
import type { Restaurant } from '@/lib/types';
import { ImportTranslationsDialog } from './ImportTranslationsDialog';
import { ExportTranslationsDialog } from './ExportTranslationsDialog';
import { translateText } from '@/ai/flows/translate-text-flow';

interface TranslationsDashboardProps {
  initialTranslations: TranslationDict;
  restaurantData: Restaurant;
}

export function TranslationsDashboard({ initialTranslations, restaurantData }: TranslationsDashboardProps) {
  const [isPending, startTransition] = useTransition();
  const [isAiTranslating, startAiTranslation] = useTransition();
  const { toast } = useToast();
  const [translations, setTranslations] = useState(initialTranslations);
  const [searchQuery, setSearchQuery] = useState('');

  const handleTranslationChange = (key: TranslationKey, lang: 'en' | 'th', value: string) => {
    setTranslations(current => ({
      ...current,
      [key]: {
        ...current[key],
        [lang]: value,
      }
    }));
  };

  const handleSaveChanges = () => {
    startTransition(async () => {
      const result = await saveTranslationsAction(translations);
      if (result.error) {
        toast({ variant: 'destructive', title: 'Error saving translations', description: result.error });
      } else {
        toast({ title: 'Translations Saved', description: 'Your changes have been saved successfully.' });
      }
    });
  };

  const handleAiTranslate = () => {
    startAiTranslation(async () => {
      const textsToTranslateEnToTh: { key: TranslationKey; text: string }[] = [];
      const textsToTranslateThToEn: { key: TranslationKey; text: string }[] = [];

      (Object.keys(translations) as TranslationKey[]).forEach(key => {
        const entry = translations[key];
        if (entry.en && !entry.th) {
          textsToTranslateEnToTh.push({ key, text: entry.en });
        } else if (entry.th && !entry.en) {
          textsToTranslateThToEn.push({ key, text: entry.th });
        }
      });
      
      if (textsToTranslateEnToTh.length === 0 && textsToTranslateThToEn.length === 0) {
        toast({ title: 'Nothing to Translate', description: 'All fields have translations.' });
        return;
      }
      
      try {
        let newTranslationsState = { ...translations };

        if (textsToTranslateEnToTh.length > 0) {
          const result = await translateText({
            texts: textsToTranslateEnToTh.map(t => t.text),
            targetLanguage: 'Thai',
          });
          if (result.translations) {
            result.translations.forEach((translatedText, index) => {
              const original = textsToTranslateEnToTh[index];
              newTranslationsState[original.key] = { ...newTranslationsState[original.key], th: translatedText };
            });
          }
        }
        
        if (textsToTranslateThToEn.length > 0) {
          const result = await translateText({
            texts: textsToTranslateThToEn.map(t => t.text),
            targetLanguage: 'English',
          });
          if (result.translations) {
            result.translations.forEach((translatedText, index) => {
              const original = textsToTranslateThToEn[index];
              newTranslationsState[original.key] = { ...newTranslationsState[original.key], en: translatedText };
            });
          }
        }

        setTranslations(newTranslationsState);
        toast({ title: 'AI Translation Complete', description: `Translated ${textsToTranslateEnToTh.length + textsToTranslateThToEn.length} fields.` });

      } catch (error) {
        console.error("AI translation failed:", error);
        toast({ variant: 'destructive', title: 'AI Translation Failed', description: 'Could not translate the missing fields.' });
      }
    });
  };

  const filteredTranslationKeys = useMemo(() => {
    const keys = Object.keys(translations).sort() as TranslationKey[];
    if (!searchQuery) return keys;
    const lowerCaseQuery = searchQuery.toLowerCase();
    return keys.filter(key => 
        key.toLowerCase().includes(lowerCaseQuery) ||
        translations[key].en.toLowerCase().includes(lowerCaseQuery) ||
        translations[key].th.toLowerCase().includes(lowerCaseQuery)
    );
  }, [translations, searchQuery]);

  return (
    <div className="space-y-6">
       <div className="flex flex-col wide:flex-row wide:items-center wide:justify-between gap-4">
          <div className="flex-1">
              <h1 className="text-2xl font-bold">Translation Management</h1>
              <p className="text-muted-foreground">Edit English and Thai translations for the application UI.</p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
              <ImportTranslationsDialog 
                restaurantId={restaurantData.id}
                translationsImportUrl={restaurantData.translationsImportUrl}
              />
              <ExportTranslationsDialog translations={initialTranslations} />
              <Button onClick={handleAiTranslate} disabled={isPending || isAiTranslating} variant="outline">
                  {isAiTranslating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Languages className="mr-2 h-4 w-4" />}
                  AI Translate Missing
              </Button>
              <Button onClick={handleSaveChanges} disabled={isPending || isAiTranslating}>
                  {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save Changes
              </Button>
          </div>
      </div>
      <Card>
        <CardHeader>
            <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search keys or text..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8"
                />
            </div>
        </CardHeader>
        <CardContent>
            <div className="border rounded-lg overflow-auto max-h-[65vh]">
                <Table>
                    <TableHeader className="sticky top-0 bg-background z-10">
                        <TableRow>
                        <TableHead className="w-[250px]">Key</TableHead>
                        <TableHead>English</TableHead>
                        <TableHead>Thai</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredTranslationKeys.map(key => (
                        <TableRow key={key}>
                            <TableCell className="font-mono text-xs text-muted-foreground">{key}</TableCell>
                            <TableCell>
                            <Input
                                value={translations[key].en}
                                onChange={(e) => handleTranslationChange(key, 'en', e.target.value)}
                            />
                            </TableCell>
                            <TableCell>
                            <Input
                                value={translations[key].th}
                                onChange={(e) => handleTranslationChange(key, 'th', e.target.value)}
                                className="font-sans" // Use standard font for Thai
                            />
                            </TableCell>
                        </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
