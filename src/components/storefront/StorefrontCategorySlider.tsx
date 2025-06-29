
'use client';

import React, { useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StorefrontCategorySliderProps {
  categorizedFoods: [string, any[]][];
  activeSection: string;
}

export function StorefrontCategorySlider({ categorizedFoods, activeSection }: StorefrontCategorySliderProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const categoryRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const scrollCategories = (direction: 'left' | 'right') => {
    if (scrollContainerRef.current) {
      const scrollAmount = direction === 'left' ? -200 : 200;
      scrollContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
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
       <Button variant="ghost" size="icon" className="absolute left-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-background/80 hover:bg-background" onClick={() => scrollCategories('left')}>
        <ChevronLeft className="h-5 w-5" />
      </Button>
      <div className="flex items-center space-x-2 overflow-x-auto scrollbar-hide px-10" ref={scrollContainerRef}>
        {categorizedFoods.map(([category, foods]) => {
            const isActive = activeSection === category;
            return (
                <div 
                    key={category} 
                    className="relative flex-shrink-0"
                    ref={(el) => {
                        if (el) categoryRefs.current.set(category, el);
                        else categoryRefs.current.delete(category);
                    }}
                >
                    <Button
                        variant="ghost"
                        onClick={(e) => scrollToSection(e, category)}
                        className={cn(
                            "rounded-none text-base whitespace-nowrap px-2 pb-3 pt-2 h-auto text-muted-foreground hover:text-foreground",
                            isActive && "text-foreground font-semibold"
                        )}
                    >
                        {category} ({foods.length})
                    </Button>
                    {isActive && (
                        <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-foreground" />
                    )}
                </div>
            );
        })}
      </div>
      <Button variant="ghost" size="icon" className="absolute right-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-background/80 hover:bg-background" onClick={() => scrollCategories('right')}>
        <ChevronRight className="h-5 w-5" />
      </Button>
    </div>
  );
}
