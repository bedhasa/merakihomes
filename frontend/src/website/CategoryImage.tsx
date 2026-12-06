import React from 'react';
import { CATEGORY_PLACEHOLDER, categoryImage } from './imageAssets';

type CategoryImageProps = Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> & {
  src?: string | null;
  alt: string;
};

/** Category image that shows the neutral placeholder when the URL is empty or fails to load. */
export const CategoryImage: React.FC<CategoryImageProps> = ({ src, alt, ...rest }) => (
  <img
    {...rest}
    src={categoryImage(src)}
    alt={alt}
    onError={(event) => {
      const img = event.currentTarget;
      if (!img.src.endsWith(CATEGORY_PLACEHOLDER)) img.src = CATEGORY_PLACEHOLDER;
    }}
  />
);
