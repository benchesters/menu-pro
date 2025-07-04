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
  const categoryRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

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
       <Button variant="ghost" size="icon" className="absolute left-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-background/80 hover:bg-background hidden lg:flex" onClick={() => scrollCategories('left')}>
        <ChevronLeft className="h-5 w-5" />
      </Button>
      <div ref={scrollContainerRef} className="flex items-stretch space-x-2 overflow-x-auto scrollbar-hide lg:px-10 h-full">
        {categorizedFoods.map(([category, foods]) => {
            const isActive = activeSection === category;
            return (
                <Button
                    key={category}
                    ref={(el) => {
                        if (el) categoryRefs.current.set(category, el);
                        else categoryRefs.current.delete(category);
                    }}
                    variant="ghost"
                    onClick={(e) => scrollToSection(e, category)}
                    className={cn(
                        "group relative rounded-none text-sm whitespace-nowrap px-4 transition-colors duration-200 h-full flex-shrink-0 py-0",
                        "hover:bg-muted",
                        isActive
                            ? "text-foreground font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                    )}
                >
                    {category} ({foods.length})
                     {/* Full-width underline for ACTIVE state */}
                    <div
                        className={cn(
                        "absolute bottom-0 left-0 h-[3px] bg-foreground transition-all duration-200 ease-in-out",
                        isActive ? "w-full" : "w-0"
                        )}
                    />
                    {/* Small, centered underline for HOVER state (on non-active items) */}
                    <div
                        className={cn(
                            "absolute bottom-0 left-1/2 h-[3px] w-0 -translate-x-1/2 bg-foreground transition-all duration-200 ease-in-out",
                            !isActive && "group-hover:w-8"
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
