import React from 'react';
import { PHOTOS, PhotoSlot } from '../data/catalog';
import { ImageWithFallback } from './ImageWithFallback';

interface ShopPhotoProps {
  slot: Exclude<PhotoSlot, 'hero'>;
}

/** Wide photo banner shown under each shop's page header. */
export const ShopPhoto: React.FC<ShopPhotoProps> = ({ slot }) => {
  const photo = PHOTOS[slot];
  return (
    <div className="mt-gutter-lg rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low">
      <ImageWithFallback
        src={photo.src}
        fallbackSrc={photo.fallbackSrc}
        alt={photo.alt}
        label={photo.label}
        icon={photo.icon}
        priority
        className="w-full h-36 sm:h-44 md:h-52 object-cover"
      />
    </div>
  );
};
