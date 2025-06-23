
'use client';
import { useState } from 'react';
import type { Restaurant, ToppingGroup } from '@/lib/types';
import { useLanguage } from '@/hooks/use-language';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus } from 'lucide-react';

interface ChoiceGroupsDashboardProps {
    restaurantData: Restaurant;
}

export function ChoiceGroupsDashboard({ restaurantData }: ChoiceGroupsDashboardProps) {
    const choiceGroups = restaurantData.menu.toppings || [];
    const { language } = useLanguage();
    const [selectedGroup, setSelectedGroup] = useState<ToppingGroup | null>(choiceGroups[0] || null);

    const showEn = language === 'en' || language === 'both';
    const showTh = language === 'th' || language === 'both';

    return (
        <div>
            <div className="flex justify-between items-center mb-4">
                <div>
                    <h1 className="text-2xl font-bold">Choice Groups Management</h1>
                    <p className="text-muted-foreground">Manage your topping and choice groups here.</p>
                </div>
                <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Add Group
                </Button>
            </div>
            
            <div className="grid md:grid-cols-[300px_1fr] gap-6">
                <aside>
                    <div className="border rounded-lg bg-white p-4 h-full">
                        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">Groups</h3>
                        <ul className="space-y-1">
                            {choiceGroups.map(group => (
                                <li 
                                    key={group.id} 
                                    className={cn(
                                        "p-2 rounded-md hover:bg-muted font-medium text-sm cursor-pointer",
                                        selectedGroup?.id === group.id && 'bg-blue-100 text-primary hover:bg-blue-100'
                                    )}
                                    onClick={() => setSelectedGroup(group)}
                                >
                                    {showEn && <span>{group.name}</span>}
                                    {showTh && <span className="ml-2 text-muted-foreground">{group.name_th}</span>}
                                    <span className="text-xs text-muted-foreground ml-2">({group.options.length})</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </aside>
                <main>
                    {selectedGroup ? (
                        <Card>
                            <CardHeader>
                                <div className="flex justify-between items-start">
                                    <div>
                                        {showEn && <CardTitle>{selectedGroup.name}</CardTitle>}
                                        {showTh && <CardTitle className={showEn ? 'mt-1' : ''}>{selectedGroup.name_th}</CardTitle>}
                                        {showEn && <CardDescription className="mt-1">{selectedGroup.description}</CardDescription>}
                                        {showTh && <CardDescription>{selectedGroup.description_th}</CardDescription>}
                                    </div>
                                    <Button variant="outline">Edit Group</Button>
                                </div>
                                <div className="text-sm text-muted-foreground pt-4">
                                    <span>Min choices: {selectedGroup.quantity_minimum}</span>
                                    <span className="ml-4">Max choices: {selectedGroup.quantity_maximum}</span>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <h4 className="font-semibold mb-2">Options</h4>
                                <div className="border rounded-lg">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Name</TableHead>
                                                <TableHead className="text-right">Price</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {selectedGroup.options.map(option => (
                                                <TableRow key={option.id}>
                                                    <TableCell>
                                                        {showEn && <div className="font-medium">{option.name}</div>}
                                                        {showTh && <div className="text-muted-foreground">{option.name_th}</div>}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        ฿{option.price.toFixed(2)}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                            {selectedGroup.options.length === 0 && (
                                                <TableRow>
                                                    <TableCell colSpan={2} className="text-center text-muted-foreground">
                                                        No options in this group.
                                                    </TableCell>
                                                </TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="border rounded-lg bg-white p-6 h-full text-center flex items-center justify-center">
                            <div>
                                <h2 className="text-lg font-semibold">Select a group to begin editing</h2>
                                <p className="text-sm text-muted-foreground">Or create a new one to get started.</p>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    )
}
