import * as React from 'react';
import { useMemo, useState, useEffect } from 'react';
import { X, Filter, Search, Tag, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TypeDef {
  key: string;
  label: string;
  icon?: string;
}

export interface FilterItem {
  type: string;
  categories?: string[];
  tags?: string[];
  date?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  excerpt?: string;
}

type MatchMode = 'any' | 'all';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface FilterControlsProps<T extends FilterItem> {
  /** All items before filtering. */
  items: T[];
  /** Optional type definitions. When omitted, types are derived from items. */
  types?: TypeDef[];
  /** When false, no filter UI is rendered and all items pass through. */
  filterable?: boolean;
  /** Default active type. */
  defaultType?: string;
  /** Layout for type filtering. */
  typeLayout?: 'tabs' | 'select';
  /** Label for the type selector. */
  typeLabel?: string;
  /** Enable full-text partial search. */
  searchable?: boolean;
  /** Enable years filter based on date. */
  enableYearFilter?: boolean;
  /** Path for synchronizing filters in URL query parameters. */
  basePath?: string;
  /** Render function receiving the filtered item list, a key, and action helpers */
  children: (
    filtered: T[],
    filterKey: string,
    actions: {
      setActiveType: (type: string) => void;
      setSelectedTags: (tags: string[]) => void;
      toggleTag: (tag: string) => void;
      clearAllFilters: () => void;
    }
  ) => React.ReactNode;
}

const formatName = (str: string) => {
  if (str === 'AdviceandResources') return 'Advice & Resources';
  return str.replace(/([A-Z])/g, ' $1').trim();
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

function FilterControls<T extends FilterItem>({
  items,
  types,
  filterable = false,
  defaultType = 'all',
  typeLayout = 'tabs',
  typeLabel = 'Category',
  searchable = true,
  enableYearFilter = false,
  basePath,
  children,
}: FilterControlsProps<T>) {
  // When filtering is disabled, skip all state/memo overhead and pass items through.
  if (!filterable) {
    return <>{children(items, 'all-', {
      setActiveType: () => {},
      setSelectedTags: () => {},
      toggleTag: () => {},
      clearAllFilters: () => {},
    })}</>;
  }

  const [searchQuery, setSearchQuery] = useState('');
  const [activeType, setActiveType] = useState<string>(() => {
    if (basePath) {
      const params = new URLSearchParams(window.location.search);
      return params.get('category') || params.get('type') || defaultType;
    }
    return defaultType;
  });

  const [selectedTags, setSelectedTags] = useState<string[]>(() => {
    if (basePath) {
      const tag = new URLSearchParams(window.location.search).get('tag');
      return tag ? [tag] : [];
    }
    return [];
  });

  const [activeYear, setActiveYear] = useState<number | null>(() => {
    if (basePath) {
      const yr = new URLSearchParams(window.location.search).get('year');
      return yr ? Number(yr) : null;
    }
    return null;
  });

  const [matchMode, setMatchMode] = useState<MatchMode>('any');

  // URL State Sync
  useEffect(() => {
    if (!basePath) return;
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setActiveType(params.get('category') || params.get('type') || defaultType);
      const tag = params.get('tag');
      setSelectedTags(tag ? [tag] : []);
      const yr = params.get('year');
      setActiveYear(yr ? Number(yr) : null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [basePath, defaultType]);

  // Derive unique years from items
  const allYears = useMemo(() => {
    if (!enableYearFilter) return [];
    const yrs = new Set<number>();
    items.forEach((p) => {
      if (p.date) {
        const y = new Date(p.date).getFullYear();
        if (!isNaN(y)) yrs.add(y);
      }
    });
    return Array.from(yrs).sort((a, b) => b - a);
  }, [items, enableYearFilter]);

  // Derive type definitions from items when not explicitly provided.
  const derivedTypes = useMemo(() => {
    if (types && types.length > 0) return types;
    const allTypes = new Set<string>();
    items.forEach((i) => {
      if (i.type) allTypes.add(i.type);
      if (i.categories) {
        i.categories.forEach((cat) => allTypes.add(cat));
      }
    });
    const uniqueTypes = Array.from(allTypes);
    return uniqueTypes.map((t) => ({
      key: t,
      label: formatName(t),
    }));
  }, [items, types]);

  // airtight assertions preventing category/tag state overlapping
  useEffect(() => {
    const categoryKeys = derivedTypes.map((t) => t.key);
    const categoryLabels = derivedTypes.map((t) => t.label);
    const categoryNames = new Set([
      ...categoryKeys.map((c) => c.toLowerCase()),
      ...categoryLabels.map((c) => c.toLowerCase()),
    ]);
    
    const invalidTags = selectedTags.filter((tag) => categoryNames.has(tag.toLowerCase()));
    if (invalidTags.length > 0) {
      console.warn(`[FilterControls] Assertion Warning: Tag list contains category values: ${invalidTags.join(', ')}. Discarding invalid tags.`);
      setSelectedTags(selectedTags.filter((tag) => !categoryNames.has(tag.toLowerCase())));
    }
  }, [selectedTags, derivedTypes]);

  useEffect(() => {
    if (activeType && activeType !== 'all') {
      const activeTypeLower = activeType.toLowerCase();
      if (selectedTags.some((tag) => tag.toLowerCase() === activeTypeLower)) {
        console.warn(`[FilterControls] Assertion Warning: Active category "${activeType}" is also present in selected tags. Discarding category from selected tags.`);
        setSelectedTags(selectedTags.filter((tag) => tag.toLowerCase() !== activeTypeLower));
      }
    }
  }, [activeType, selectedTags]);

  const updateFiltersInUrl = (
    type: string | null,
    tags: string[],
    year: number | null,
  ) => {
    if (!basePath) return;
    const params = new URLSearchParams(window.location.search);
    
    if (type && type !== 'all') {
      params.set('category', type);
    } else {
      params.delete('category');
      params.delete('type');
    }

    if (tags.length > 0) {
      params.set('tag', tags[0]);
    } else {
      params.delete('tag');
    }

    if (year) {
      params.set('year', year.toString());
    } else {
      params.delete('year');
    }

    const qs = params.toString();
    window.history.pushState(null, '', qs ? `${basePath}?${qs}` : basePath);
  };

  // Only types present in the current item set.
  const presentTypes = useMemo(() => {
    const present = new Set<string>();
    items.forEach((i) => {
      if (i.type) present.add(i.type);
      if (i.categories) {
        i.categories.forEach((cat) => present.add(cat));
      }
    });
    return derivedTypes.filter((t) => present.has(t.key));
  }, [items, derivedTypes]);

  // Final visible list after all combined filters
  const visible = useMemo(() => {
    return items.filter((it) => {
      // 1. Text Search Filter (partial-match)
      if (searchable && searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = it.title?.toLowerCase().includes(q) || false;
        const matchSubtitle = it.subtitle?.toLowerCase().includes(q) || false;
        const matchDescription = it.description?.toLowerCase().includes(q) || false;
        const matchExcerpt = it.excerpt?.toLowerCase().includes(q) || false;
        const matchType = it.type?.toLowerCase().includes(q) || false;
        const matchTags = it.tags?.some((t) => t.toLowerCase().includes(q)) || false;
        
        if (!matchTitle && !matchSubtitle && !matchDescription && !matchExcerpt && !matchType && !matchTags) {
          return false;
        }
      }

      // 2. Type / Category Filter
      if (activeType && activeType !== 'all') {
        const hasCategory = it.type === activeType || (it.categories && it.categories.includes(activeType));
        if (!hasCategory) return false;
      }

      // 3. Tag Filter
      if (selectedTags.length > 0) {
        const itTags = it.tags ?? [];
        const hasMatch = matchMode === 'any'
          ? selectedTags.some((t) => itTags.some(itTag => itTag.toLowerCase() === t.toLowerCase()))
          : selectedTags.every((t) => itTags.some(itTag => itTag.toLowerCase() === t.toLowerCase()));
        if (!hasMatch) return false;
      }

      // 4. Year Filter
      if (enableYearFilter && activeYear) {
        if (it.date) {
          const y = new Date(it.date).getFullYear();
          if (y !== activeYear) return false;
        } else {
          return false;
        }
      }

      return true;
    });
  }, [items, searchQuery, activeType, selectedTags, matchMode, activeYear, searchable, enableYearFilter]);

  // Tags available in the current type-filtered set, sorted by frequency.
  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    const sourceItems = activeType === 'all' 
      ? items 
      : items.filter((i) => i.type === activeType || (i.categories && i.categories.includes(activeType)));
    
    for (const it of sourceItems) {
      for (const tag of it.tags ?? []) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag, count]) => ({ tag, count }));
  }, [items, activeType]);

  // Handlers
  const toggleTag = (tag: string) => {
    const nextTags = selectedTags.includes(tag)
      ? selectedTags.filter((t) => t !== tag)
      : [tag]; // For URL single-tag mapping, we select one at a time.
    setSelectedTags(nextTags);
    updateFiltersInUrl(activeType, nextTags, activeYear);
  };

  const clearTags = () => {
    setSelectedTags([]);
    updateFiltersInUrl(activeType, [], activeYear);
  };

  const handleTypeChange = (key: string) => {
    setActiveType(key);
    updateFiltersInUrl(key, selectedTags, activeYear);
  };

  const handleYearChange = (year: number | null) => {
    setActiveYear(year);
    updateFiltersInUrl(activeType, selectedTags, year);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setActiveType('all');
    setSelectedTags([]);
    setActiveYear(null);
    if (basePath) {
      window.history.pushState(null, '', basePath);
    }
  };

  const tabs = [
    { key: 'all', label: 'All' },
    ...presentTypes.map((t) => ({ key: t.key, label: t.label })),
  ];

  return (
    <div className="space-y-4 min-w-0 w-full animate-fade-in">
      {/* 1. Full-Width Search Input (if searchable) */}
      {searchable && (
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by keyword, tag, or topic..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-9 pr-9 bg-background border border-input rounded-md text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* 2. Toolbar filters */}
      <div className="flex flex-wrap gap-2.5 items-center">
        {/* Category Selector Tabs */}
        {typeLayout === 'tabs' && (
          <div
            role="tablist"
            aria-label="Filter by type"
            className="inline-flex items-center gap-1 rounded-md border bg-muted/40 p-1"
          >
            {tabs.map((f) => {
              const count = f.key === 'all'
                ? items.length
                : items.filter((i) => i.type === f.key || (i.categories && i.categories.includes(f.key))).length;
              const isActive = f.key === activeType;
              return (
                <button
                  key={f.key}
                  role="tab"
                  aria-selected={isActive}
                  type="button"
                  onClick={() => handleTypeChange(f.key)}
                  className={cn(
                    'rounded-sm px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {f.label}
                  <span className="ml-1.5 text-xs text-muted-foreground">{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Category Selector Dropdown */}
        {typeLayout === 'select' && (
          <Select value={activeType} onValueChange={handleTypeChange}>
            <SelectTrigger className="w-full sm:w-[170px] h-10 text-left">
              <SelectValue placeholder={typeLabel} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All {typeLabel === 'Category' ? 'Categories' : `${typeLabel}s`}</SelectItem>
              {presentTypes.map((t) => (
                <SelectItem key={t.key} value={t.key}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Tag Filter Popover */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-10 gap-2 w-full sm:w-[150px] justify-between text-left font-normal border-input">
              <span className="truncate">
                {selectedTags.length > 0 ? `#${selectedTags[0]}` : "All Tags"}
              </span>
              <Filter className="h-3.5 w-3.5 opacity-50 shrink-0" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64 p-0">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <div className="text-xs font-semibold text-muted-foreground">
                Filter by tag
              </div>
              {selectedTags.length > 0 && (
                <Button variant="ghost" size="sm" onClick={clearTags} className="h-auto p-1 text-[10px] hover:bg-accent">
                  Clear
                </Button>
              )}
            </div>
            <ScrollArea className="max-h-64 p-1">
              <div className="space-y-0.5">
                <button
                  onClick={clearTags}
                  className={cn(
                    "w-full text-left px-2 py-1.5 text-sm rounded-sm transition-colors hover:bg-accent",
                    selectedTags.length === 0 ? "bg-accent font-semibold" : ""
                  )}
                >
                  All Tags
                </button>
                {availableTags.length === 0 ? (
                  <div className="p-2 text-xs text-muted-foreground">
                    No tags available.
                  </div>
                ) : (
                  availableTags.map(({ tag, count }) => {
                    const isSelected = selectedTags.some(t => t.toLowerCase() === tag.toLowerCase());
                    return (
                      <button
                        key={tag}
                        onClick={() => toggleTag(tag)}
                        className={cn(
                          "w-full text-left px-2 py-1.5 text-sm rounded-sm transition-colors hover:bg-accent flex justify-between items-center",
                          isSelected ? "bg-accent font-semibold text-primary" : ""
                        )}
                      >
                        <span className="truncate">#{tag}</span>
                        <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">{count}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </PopoverContent>
        </Popover>

        {/* Year Selector Dropdown (if enableYearFilter) */}
        {enableYearFilter && (
          <Select value={activeYear ? activeYear.toString() : "all"} onValueChange={(val) => handleYearChange(val === 'all' ? null : Number(val))}>
            <SelectTrigger className="w-full sm:w-[120px] h-10 text-left">
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              {allYears.map((yr) => (
                <SelectItem key={yr} value={yr.toString()}>
                  {yr}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Count summary in toolbar */}
        <div className="ml-auto text-xs text-muted-foreground hidden sm:block">
          {visible.length} of {items.length}
        </div>
      </div>

      {/* 3. Popular Tags Row */}
      {availableTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 items-center text-xs text-muted-foreground pt-1 animate-fade-in">
          <span className="flex items-center gap-1 shrink-0"><Tag className="w-3.5 h-3.5 text-muted-foreground/60" /> Popular tags:</span>
          <div className="flex flex-wrap gap-1.5">
            {availableTags.slice(0, 8).map(({ tag }) => {
              const isSelected = selectedTags.some(t => t.toLowerCase() === tag.toLowerCase());
              return (
                <button
                  key={tag}
                  onClick={() => toggleTag(tag)}
                  className={cn(
                    "px-2.5 py-0.5 rounded-full border transition-all text-xs font-medium",
                    isSelected
                      ? "bg-primary border-primary text-primary-foreground font-semibold shadow-sm"
                      : "bg-background hover:bg-accent hover:text-foreground text-muted-foreground border-input"
                  )}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Active chips list */}
      {(selectedTags.length > 0 || (activeType && activeType !== 'all') || activeYear || searchQuery) && (
        <div className="flex flex-wrap items-center gap-2 p-2 bg-muted/40 rounded-lg border text-sm animate-fade-in">
          <span className="text-xs text-muted-foreground mr-1">Active filters:</span>
          
          {searchQuery && (
            <Badge variant="secondary" className="gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-background border">
              Search: "{searchQuery}"
              <button onClick={() => setSearchQuery('')} className="hover:text-destructive transition-colors ml-1" aria-label="Clear search filter">
                <X className="w-3 h-3" />
              </button>
            </Badge>
          )}

          {activeType && activeType !== 'all' && (
            <Badge variant="secondary" className="gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-background border">
              {typeLabel}: {formatName(activeType)}
              <button onClick={() => handleTypeChange('all')} className="hover:text-destructive transition-colors ml-1" aria-label="Clear category filter">
                <X className="w-3 h-3" />
              </button>
            </Badge>
          )}

          {selectedTags.map(tag => (
            <Badge key={tag} variant="secondary" className="gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-background border">
              Tag: #{tag}
              <button onClick={() => toggleTag(tag)} className="hover:text-destructive transition-colors ml-1" aria-label="Clear tag filter">
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}

          {activeYear && (
            <Badge variant="secondary" className="gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-background border">
              Year: {activeYear}
              <button onClick={() => handleYearChange(null)} className="hover:text-destructive transition-colors ml-1" aria-label="Clear year filter">
                <X className="w-3 h-3" />
              </button>
            </Badge>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={clearAllFilters}
            className="text-xs font-semibold text-primary hover:text-link-hover p-1 h-auto ml-auto hover:bg-transparent"
          >
            Clear All
          </Button>
        </div>
      )}

      {/* Render matching child components, passing action helpers */}
      {children(
        visible,
        `${activeType}-${selectedTags.join(',')}-${activeYear}-${searchQuery}`,
        {
          setActiveType: handleTypeChange,
          setSelectedTags,
          toggleTag,
          clearAllFilters,
        }
      )}
    </div>
  );
}

export default FilterControls;
