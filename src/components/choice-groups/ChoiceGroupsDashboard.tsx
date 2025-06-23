
'use client';
import type { Restaurant } from '@/lib/types';
import { useLanguage } from '@/hooks/use-language';

interface ChoiceGroupsDashboardProps {
    restaurantData: Restaurant;
}

export function ChoiceGroupsDashboard({ restaurantData }: ChoiceGroupsDashboardProps) {
    const choiceGroups = restaurantData.menu.toppings || [];
    const { language } = useLanguage();

    return (
        <div>
            <div className="flex justify-between items-center mb-4">
                <div>
                    <h1 className="text-2xl font-bold">Choice Groups Management</h1>
                    <p className="text-muted-foreground">Manage your topping and choice groups here.</p>
                </div>
            </div>
            
            <div className="grid md:grid-cols-[300px_1fr] gap-6">
                <aside>
                    <div className="border rounded-lg bg-white p-4 h-full">
                        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">Groups</h3>
                        <ul className="space-y-1">
                            {choiceGroups.map(group => (
                                <li key={group.id} className="p-2 rounded-md hover:bg-muted font-medium text-sm">
                                    {(language === 'en' || language === 'both') && <span>{group.name}</span>}
                                    {(language === 'th' || language === 'both') && <span className="ml-2 text-muted-foreground">{group.name_th}</span>}
                                    <span className="text-xs text-muted-foreground ml-2">({group.options.length})</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </aside>
                <main>
                    <div className="border rounded-lg bg-white p-6 h-full text-center flex items-center justify-center">
                        <div>
                            <h2 className="text-lg font-semibold">Select a group to begin editing</h2>
                            <p className="text-sm text-muted-foreground">Editing functionality is coming soon.</p>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    )
}
