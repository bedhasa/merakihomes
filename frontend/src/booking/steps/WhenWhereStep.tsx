import React from 'react';
import { useTranslations } from 'next-intl';
import { DateTimePicker } from '../DateTimePicker';
import { LocationPicker, type AddressValue } from '../LocationPicker';
import { StepHeading } from './StepHeading';

type Props = {
  visitAt: string;
  onVisitAt: (visitAt: string) => void;
  address: AddressValue;
  onAddress: (patch: Partial<AddressValue>) => void;
  onLandmarkBlur: () => void;
  onAreaBlur: () => void;
  areaLabel: (area: string) => string;
  /** Translated messages keyed by field: visit, area, landmark. */
  errors: Record<string, string | undefined>;
};

/** Step 2: the visit time, then the address, in one column at every width. */
export const WhenWhereStep: React.FC<Props> = ({
  visitAt,
  onVisitAt,
  address,
  onAddress,
  onLandmarkBlur,
  onAreaBlur,
  areaLabel,
  errors,
}) => {
  const t = useTranslations('booking');
  return (
    <div>
      <StepHeading>{t('steps.whenWhere')}</StepHeading>
      <div className="mt-4 grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-y-7">
        <DateTimePicker visitAt={visitAt} onChange={onVisitAt} error={errors.visit} />
        <section aria-labelledby="booking-where-title" className="border-t border-slate-200 pt-6 dark:border-slate-700">
          <h2 id="booking-where-title" className="mb-3 flex min-h-9 items-center text-base font-semibold text-[#102A43] dark:text-white">
            {t('where.title')}
          </h2>
          <LocationPicker
            value={address}
            onChange={onAddress}
            areaLabel={areaLabel}
            errors={{ area: errors.area, landmark: errors.landmark }}
            onLandmarkBlur={onLandmarkBlur}
            onAreaBlur={onAreaBlur}
          />
        </section>
      </div>
    </div>
  );
};
