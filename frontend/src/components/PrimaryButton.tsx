import React from 'react';
import { LoaderCircle } from 'lucide-react';

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Shows a spinner and `loadingLabel`, and blocks further clicks. */
  loading?: boolean;
  loadingLabel?: string;
  /** A light edge for dark photos and navy panels, where the navy fill alone would blend in. */
  onDark?: boolean;
};

/**
 * The one main action on a page: "Book now" on the website, Continue and "Send request" in the booking
 * flow. Same navy fill, height, radius, hover and focus ring everywhere (the `btn-primary` class).
 */
export const PrimaryButton: React.FC<Props> = ({
  loading = false,
  loadingLabel,
  onDark = false,
  className = '',
  disabled,
  children,
  type = 'button',
  ...rest
}) => (
  <button
    {...rest}
    type={type}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    className={`btn-primary ${onDark ? 'btn-primary-edge' : ''} ${className}`}
  >
    {loading && <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
    {loading && loadingLabel ? loadingLabel : children}
  </button>
);
