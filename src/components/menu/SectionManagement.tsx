'use client';
import { Button } from '@/components/ui/button';
import { Eye, Settings } from 'lucide-react';
import type { MenuCategory } from '@/lib/types';
import Link from 'next/link';

interface SectionManagementProps {
    sections: MenuCategory[];
    activeSectionName: string;
    restaurantId: number;
}

export function SectionManagement({ sections, activeSectionName, restaurantId }: SectionManagementProps) {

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
                    const isActive = activeSectionName === section.name;
                    return (
                        <li key={section.id}>
                            <Link href={`/?restaurant_id=${restaurantId}&section=${encodeURIComponent(section.name)}`} passHref>
                                <Button
                                    asChild
                                    variant="ghost"
                                    className={`w-full justify-start pl-2 font-normal h-10 ${isActive ? 'bg-blue-100 text-primary hover:bg-blue-100' : ''}`}
                                >
                                    <a>
                                        <span className={`h-2 w-2 rounded-full mr-3 ${isActive ? 'bg-green-500' : 'bg-gray-300'}`}></span>
                                        <span className="flex-1 text-left text-sm">{section.name}</span>
                                        <span className="text-muted-foreground text-xs">{section.products.length}</span>
                                    </a>
                                </Button>
                            </Link>
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}
