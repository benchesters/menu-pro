
'use client';

import React, { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StorefrontCategorySliderProps {
  categorizedFoods: [string, any[]][];
  activeSection: string;
}

export function StorefrontCategorySlider({ categorizedFoods, activeSection }: StorefrontCategorySliderProps) {
  const categoriesRef = useRef<HTMLDivElement>(null);

  const scrollCategories = (direction: 'left' | 'right') => {
    if (categoriesRef.current) {
      const scrollAmount = direction === 'left' ? -200 : 200;
      categoriesRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const scrollToSection = (e: React.MouseEvent<HTMLButtonElement>, category: string) => {
    e.preventDefault();
    const section = document.getElementById(category);
    if (section) {
        const yOffset = -120; // Accounts for sticky header height
        const y = section.getBoundingClientRect().top + window.pageYOffset + yOffset;
        window.scrollTo({ top: y, behavior: 'smooth' });
    }
  }

  return (
    <div className="relative flex-1 overflow-hidden">
       <Button variant="ghost" size="icon" className="absolute left-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-background/80 hover:bg-background" onClick={() => scrollCategories('left')}>
        <ChevronLeft className="h-5 w-5" />
      </Button>
      <div className="flex items-center space-x-2 overflow-x-auto scrollbar-hide px-10" ref={categoriesRef}>
        {categorizedFoods.map(([category, foods]) => (
          <Button
            key={category}
            variant="ghost"
            onClick={(e) => scrollToSection(e, category)}
            className={cn(
                "rounded-full text-base whitespace-nowrap px-4 py-2 h-auto",
                activeSection === category && 'bg-primary/10 text-primary font-bold hover:bg-primary/20 hover:text-primary'
            )}
          >
            {category} ({foods.length})
          </Button>
        ))}
      </div>
      <Button variant="ghost" size="icon" className="absolute right-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-background/80 hover:bg-background" onClick={() => scrollCategories('right')}>
        <ChevronRight className="h-5 w-5" />
      </Button>
    </div>
  );
}
