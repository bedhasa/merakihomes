export const PHOTO_PLACEHOLDER = '/photo-pending.svg';
export const CATEGORY_PLACEHOLDER = '/media/category-placeholder.svg';

export function serviceImageAlt(name?: string): string {
  return `Photo placeholder: Ethiopian home professional providing ${name ?? 'home'} services`;
}

export function serviceImage(_id: string, _image?: string): string {
  return PHOTO_PLACEHOLDER;
}

/** Category image URL, or the neutral placeholder when the category has none. */
export function categoryImage(image?: string | null): string {
  return image?.trim() ? image : CATEGORY_PLACEHOLDER;
}
