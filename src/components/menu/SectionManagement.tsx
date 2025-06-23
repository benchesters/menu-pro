'use client';
import { Button } from '@/components/ui/button';
import { Eye, Settings } from 'lucide-react';
import { useMemo } from 'react';

interface SectionManagementProps {
    sections: string[];
}

export function SectionManagement({ sections }: SectionManagementProps) {
    const activeSection = 'Buy1 Get 1 Promotion';

    const categoryCounts = useMemo(() => ({
      'Buy1 Get 1 Promotion': 6,
      'Breakfast': 16,
      'Appetizers': 19,
      'Soups and Gumbos': 7,
      'Salads': 9,
      'Fajitas': 4,
      'Sandwiches': 10,
      'Classic Pastas': 9,
      'Burgers': 11,
      'Pizzas': 7,
      'South of the Border Mexican': 5,
      'BBQ Ribs': 3,
      'Shrimps and Crab Meat': 9,
      'Shrimp and Shell Fish': 5,
      'Creole Fish': 9,
      'Cajun Chicken': 6,
      'Louisiana Pork Sausages': 7,
      'Lamb Entrees': 2,
      'Entrees': 2,
      'Desserts': 1,
      'Drinks': 1,
      'Sides': 0
    }), []);

    return (
        <div className="border rounded-lg bg-white p-4 h-full">
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Section Management</h3>
                <div className="flex items-center gap-2">
                    <button className="text-muted-foreground hover:text-foreground"><Eye className="h-4 w-4" /></button>
                    <button className="text-muted-foreground hover:text-foreground"><Settings className="h-4 w-4" /></button>
                </div>
            </div>
            <ul className="space-y-1">
                {sections.map((section) => {
                    const isActive = activeSection === section;
                    return (
                        <li key={section}>
                            <Button
                                variant="ghost"
                                className={`w-full justify-start pl-2 font-normal h-10 ${isActive ? 'bg-blue-100 text-primary hover:bg-blue-100' : ''}`}
                            >
                                <span className={`h-2 w-2 rounded-full mr-3 ${isActive ? 'bg-green-500' : 'bg-gray-300'}`}></span>
                                <span className="flex-1 text-left text-sm">{section}</span>
                                <span className="text-muted-foreground text-xs">{categoryCounts[section as keyof typeof categoryCounts] || 0}</span>
                            </Button>
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}
