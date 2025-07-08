
'use client';

import React, { useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MenuCategory } from '@/lib/types';
import { useLanguage } from '@/hooks/use-language';

interface StorefrontCategorySliderProps {
  categorizedFoods: MenuCategory[];
  activeSection: string;
  onSectionSelect: (category: string) => void;
}

export function StorefrontCategorySlider({ categorizedFoods, activeSection, onSectionSelect }: StorefrontCategorySliderProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const categoryRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const { language } = useLanguage();

  const scrollCategories = (direction: 'left' | 'right') => {
    if (scrollContainerRef.current) {
      const scrollAmount = direction === 'left' ? -200 : 200;
      scrollContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const handleCategoryClick = (e: React.MouseEvent<HTMLButtonElement>, category: string) => {
    e.preventDefault();
    onSectionSelect(category); // Set active state immediately

    const section = document.getElementById(category);
    if (section) {
        const yOffset = -120; // Accounts for sticky header height
        const y = section.getBoundingClientRect().top + window.pageYOffset + yOffset;
        window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const activeElement = categoryRefs.current.get(activeSection);
    if (activeElement) {
        activeElement.scrollIntoView({
            behavior: 'smooth',
            inline: 'center',
            block: 'nearest',
        });
    }
  }, [activeSection]);


  return (
    <div className="relative flex-1 overflow-hidden">
       <Button variant="ghost" size="icon" className="absolute left-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-background/80 hover:bg-background hidden lg:flex" onClick={() => scrollCategories('left')}>
        <ChevronLeft className="h-5 w-5" />
      </Button>
      <div ref={scrollContainerRef} className="flex items-stretch space-x-2 overflow-x-auto scrollbar-hide lg:px-10 h-full">
        {categorizedFoods.map((category) => {
            const isActive = activeSection === category.id;
            const displayName = language === 'th' && category.name_th ? category.name_th : category.name;
            return (
                <Button
                    key={category.id}
                    ref={(el) => {
                        if (el) categoryRefs.current.set(category.id, el);
                        else categoryRefs.current.delete(category.id);
                    }}
                    variant="ghost"
                    onClick={(e) => handleCategoryClick(e, category.id)}
                    className="group relative rounded-none text-sm whitespace-nowrap px-4 transition-colors duration-200 h-full flex-shrink-0"
                >
                    {displayName} ({category.products.length})
                     <div
                        className={cn(
                            "absolute bottom-0 h-[3px] bg-foreground transition-all ease-in-out",
                            isActive
                                ? "w-full left-0 -translate-x-0 duration-200"
                                : "w-0 left-1/2 -translate-x-1/2 group-hover:w-8 group-hover:duration-200"
                        )}
                    />
                </Button>
            );
        })}
      </div>
      <Button variant="ghost" size="icon" className="absolute right-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-background/80 hover:bg-background hidden lg:flex" onClick={() => scrollCategories('right')}>
        <ChevronRight className="h-5 w-5" />
      </Button>
    </div>
  );
}
