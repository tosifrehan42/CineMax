import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { MediaItem } from '../types';
import { MOODS } from '../data/mediaData';
import { MediaPoster } from './MediaPoster';
import {
  mobileModalOpacityVariants,
  modalBackdropVariants,
  modalPanelVariants,
  reducedMotionVariants,
  SPRING_TACTILE,
  useCinematicMotion,
} from '../utils/motionSystem';
import { X, Dice5, Star, ArrowRight } from 'lucide-react';

interface SurpriseMeModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: MediaItem[];
  onSelectMedia: (media: MediaItem) => void;
}

export const SurpriseMeModal: React.FC<SurpriseMeModalProps> = ({
  isOpen,
  onClose,
  items,
  onSelectMedia,
}) => {
  const [selectedMood, setSelectedMood] = useState('all');
  const [isRolling, setIsRolling] = useState(false);
  const [pickedItem, setPickedItem] = useState<MediaItem | null>(() => {
    return items[Math.floor(Math.random() * items.length)] || null;
  });
  const { prefersReducedMotion, isMobileViewport } = useCinematicMotion();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleRoll = () => {
    setIsRolling(true);
    let eligible = items;
    if (selectedMood !== 'all') {
      const filtered = items.filter((item) => item.moods.includes(selectedMood));
      if (filtered.length > 0) eligible = filtered;
    }

    // Animate rolling effect
    let counter = 0;
    const interval = setInterval(() => {
      const randomIdx = Math.floor(Math.random() * eligible.length);
      setPickedItem(eligible[randomIdx]);
      counter++;
      if (counter > 8) {
        clearInterval(interval);
        setIsRolling(false);
      }
    }, 100);
  };

  return (
    <motion.div
      variants={prefersReducedMotion ? reducedMotionVariants : modalBackdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="fixed inset-0 z-50 overflow-y-auto cm-glass-backdrop flex items-center justify-center p-4"
    >
      <div className="fixed inset-0" onClick={onClose} />

      <motion.div
        variants={
          prefersReducedMotion
            ? reducedMotionVariants
            : isMobileViewport
            ? mobileModalOpacityVariants
            : modalPanelVariants
        }
        initial="hidden"
        animate="visible"
        exit="exit"
        className="relative z-10 w-full max-w-xl cm-glass-panel rounded-2xl overflow-hidden p-6 sm:p-8"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#E5E7EB] dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#E11D2E]/15 text-[#E11D2E] border border-[#E11D2E]/30">
              <Dice5 className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-['Outfit'] text-lg font-bold text-[#111827] dark:text-[#f4f4f5]">
                ReelRoulette
              </h3>
              <p className="text-xs text-[#6B7280] dark:text-[#a1a1aa]">
                Let fate curate your next cinematic journey
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white rounded-lg cm-glass-control active:scale-90 transition-transform"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mood filter pill selector (Interactive filter button group) */}
        <div className="mt-5">
          <span className="text-xs uppercase tracking-wider text-[#6B7280] dark:text-[#a1a1aa] font-semibold block mb-2">
            Target Vibe / Mood
          </span>
          <div className="flex flex-wrap gap-1.5">
            {MOODS.slice(0, 6).map((m) => (
              <motion.button
                key={m.id}
                onClick={() => setSelectedMood(m.id)}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
                transition={SPRING_TACTILE}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  selectedMood === m.id
                    ? 'bg-[#E11D2E] text-white font-semibold shadow-sm'
                    : 'cm-glass-control text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                {m.label}
              </motion.button>
            ))}
          </div>
        </div>

        {/* Revealed Title Display */}
        {pickedItem && (
          <div
            className={`mt-6 p-4 rounded-xl cm-glass-surface transition-all duration-200 flex gap-4 items-center ${
              isRolling ? 'opacity-50 scale-95' : 'opacity-100 scale-100'
            }`}
          >
            <div className="w-24 shrink-0 rounded-lg overflow-hidden border border-[#E5E7EB] dark:border-white/10">
              <MediaPoster media={pickedItem} aspect="poster" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-[#6B7280] dark:text-[#a1a1aa] mb-1">
                <span>{pickedItem.year}</span>
                <span aria-hidden="true">·</span>
                <span>{pickedItem.type === 'movie' ? 'Film' : `${pickedItem.seasons} Seasons`}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#E11D2E] dark:text-[#ff8787] font-mono font-medium flex items-center gap-0.5">
                  <Star className="w-3 h-3 fill-[#E11D2E]" />
                  {pickedItem.rating.toFixed(1)}
                </span>
              </div>

              <h4 className="font-['Outfit'] text-lg font-bold text-[#111827] dark:text-[#f4f4f5] truncate">
                {pickedItem.title}
              </h4>
              <p className="text-xs text-[#374151] dark:text-[#d4d4d8] line-clamp-2 mt-1">
                {pickedItem.synopsis}
              </p>

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => {
                    onClose();
                    onSelectMedia(pickedItem);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] dark:bg-white text-white dark:text-black font-semibold text-xs hover:bg-[#1f2937] dark:hover:bg-slate-200 transition-colors active:scale-[0.97]"
                >
                  <span>Open Title Details</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Roll Button */}
        <div className="mt-6 flex gap-3">
          <motion.button
            onClick={handleRoll}
            disabled={isRolling}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            transition={SPRING_TACTILE}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-[#E11D2E] to-[#F43F5E] hover:from-[#C81827] hover:to-[#B91C1C] text-white font-bold text-sm shadow-lg shadow-[#E11D2E]/20 transition-colors disabled:opacity-50"
          >
            <Dice5 className={`w-4 h-4 stroke-[2.5] ${isRolling ? 'animate-spin' : ''}`} />
            <span>{isRolling ? 'Selecting...' : 'Spin Again'}</span>
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
};
