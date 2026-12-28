import React from 'react';

interface SkeletonBoxProps {
  className?: string;
}

export const SkeletonBox: React.FC<SkeletonBoxProps> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`cm-skeleton-light rounded-md ${className}`}
  />
);

export const HeroSpotlightSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    role="presentation"
    className="relative w-full min-h-[296px] sm:min-h-[372px] lg:min-h-[416px] rounded-3xl overflow-hidden border border-[#ECEEF2] dark:border-white/[0.08] bg-white dark:bg-[#161820] shadow-[0_8px_28px_-10px_rgba(15,23,42,0.08)] dark:shadow-[0_14px_34px_-12px_rgba(0,0,0,0.55)]"
  >
    <div className="cm-skeleton-light absolute inset-0" />
    <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/45 to-transparent dark:from-[#111218]/95 dark:via-[#111218]/45 dark:to-transparent" />
    <div className="relative z-10 h-full min-h-[296px] sm:min-h-[372px] lg:min-h-[416px] flex flex-col justify-end p-5 sm:p-8 lg:p-10 gap-3 max-w-2xl">
      <div className="flex items-center gap-2">
        <SkeletonBox className="h-5 w-20 rounded-full" />
        <SkeletonBox className="h-5 w-14 rounded-full" />
        <SkeletonBox className="h-5 w-12 rounded-full" />
      </div>
      <SkeletonBox className="h-8 sm:h-10 lg:h-11 w-3/4 rounded-xl" />
      <SkeletonBox className="h-4 w-full max-w-lg rounded-md" />
      <SkeletonBox className="h-4 w-2/3 max-w-sm rounded-md" />
      <div className="flex items-center gap-2.5 pt-2">
        <SkeletonBox className="h-10 w-36 rounded-xl" />
        <SkeletonBox className="h-10 w-28 rounded-xl" />
      </div>
    </div>
  </div>
);

interface PosterCardSkeletonProps {
  compact?: boolean;
  className?: string;
}

export const PosterCardSkeleton: React.FC<PosterCardSkeletonProps> = ({
  compact = false,
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={`flex flex-col gap-2 shrink-0 ${className}`}
  >
    <div
      className={`aspect-[2/3] w-full overflow-hidden rounded-xl border border-[#ECEEF2] dark:border-white/[0.08] bg-white dark:bg-[#161820] ${
        compact ? '' : 'shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-none'
      }`}
    >
      <div className="cm-skeleton-light w-full h-full" />
    </div>
    <div className="space-y-1.5 px-0.5">
      <SkeletonBox className="h-3.5 w-4/5 rounded-md" />
      <SkeletonBox className="h-3 w-1/2 rounded-md" />
    </div>
  </div>
);

interface PosterCarouselRowSkeletonProps {
  count?: number;
  titleWidthClass?: string;
}

export const PosterCarouselRowSkeleton: React.FC<PosterCarouselRowSkeletonProps> = ({
  count = 6,
  titleWidthClass = 'w-44',
}) => (
  <div aria-hidden="true" className="space-y-3.5">
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-2.5">
        <SkeletonBox className="h-5 w-1.5 rounded-full" />
        <SkeletonBox className={`h-5 ${titleWidthClass} rounded-lg`} />
      </div>
      <SkeletonBox className="h-4 w-16 rounded-md" />
    </div>
    <div className="flex gap-3 sm:gap-4 overflow-hidden pb-1">
      {Array.from({ length: count }).map((_, idx) => (
        <PosterCardSkeleton
          key={idx}
          className="w-[144px] sm:w-[164px] md:w-[178px] lg:w-[186px]"
        />
      ))}
    </div>
  </div>
);

interface PosterGridSkeletonProps {
  count?: number;
}

export const PosterGridSkeleton: React.FC<PosterGridSkeletonProps> = ({
  count = 12,
}) => (
  <div
    aria-busy="true"
    aria-label="Loading titles"
    className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <PosterCardSkeleton key={idx} compact />
    ))}
  </div>
);

interface SearchResultsSkeletonProps {
  count?: number;
}

export const SearchResultsSkeleton: React.FC<SearchResultsSkeletonProps> = ({
  count = 5,
}) => (
  <div
    aria-busy="true"
    aria-label="Searching titles"
    className="p-2 space-y-1.5"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="flex items-center gap-3 px-2.5 py-2 rounded-xl"
      >
        <div className="w-10 h-14 rounded-lg overflow-hidden shrink-0 border border-[#ECEEF2] dark:border-white/[0.08] bg-white dark:bg-[#161820]">
          <div className="cm-skeleton-light w-full h-full" />
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <SkeletonBox
            className={`h-3.5 rounded-md ${idx % 2 === 0 ? 'w-2/3' : 'w-1/2'}`}
          />
          <div className="flex items-center gap-2">
            <SkeletonBox className="h-3 w-12 rounded-md" />
            <SkeletonBox className="h-3 w-10 rounded-md" />
            <SkeletonBox className="h-3 w-16 rounded-md hidden sm:block" />
          </div>
        </div>
        <SkeletonBox className="h-6 w-12 rounded-lg shrink-0" />
      </div>
    ))}
  </div>
);

export const DetailCastSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div aria-hidden="true" className="flex flex-wrap gap-2">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-[#E5E7EB] dark:border-white/[0.09] bg-[#F8F9FB] dark:bg-[#161820]"
      >
        <SkeletonBox className="w-6 h-6 rounded-full shrink-0" />
        <SkeletonBox
          className={`h-3 rounded-md ${idx % 2 === 0 ? 'w-20' : 'w-16'}`}
        />
      </div>
    ))}
  </div>
);

export const DetailSimilarSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div
    aria-hidden="true"
    className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <PosterCardSkeleton key={idx} compact />
    ))}
  </div>
);
