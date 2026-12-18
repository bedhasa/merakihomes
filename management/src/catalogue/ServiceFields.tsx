import React from 'react';
import { ManagementCategory, ManagementService } from '@shared/api';
import { slugify } from '@shared/utils/catalogue';
import { ImageUploadField } from '../ImageUploadField';
import { Field, inputClass, textareaClass, WebAddressField } from './kit';

export type ServiceForm = {
  name: string;
  slug: string;
  categoryId: string;
  description: string;
  detailDescription: string;
  suitableFor: string;
  requirements: string;
  exclusions: string;
  image: string;
  pricingType: 'fixed' | 'quotation';
  price: string;
  duration: string;
  unit: string;
};

export const SERVICE_SLUG_PATTERN = /^[a-z][a-z0-9_]{2,79}$/;

export const emptyServiceForm = (categoryId = ''): ServiceForm => ({
  name: '',
  slug: '',
  categoryId,
  description: '',
  detailDescription: '',
  suitableFor: '',
  requirements: '',
  exclusions: '',
  image: '',
  pricingType: 'fixed',
  price: '',
  duration: '60',
  unit: 'visit',
});

export const serviceFormOf = (s: ManagementService): ServiceForm => ({
  name: s.name,
  slug: s.id,
  categoryId: s.category_id,
  description: s.description,
  detailDescription: s.detail_description || '',
  suitableFor: s.suitable_for || '',
  requirements: s.requirements || '',
  exclusions: s.exclusions || '',
  image: s.image || '',
  pricingType: s.pricing_type,
  price: String(Number(s.base_price) || 0),
  duration: String(s.estimated_duration_minutes || 60),
  unit: s.unit,
});

export function validateService(form: ServiceForm, creating: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.name.trim()) errors.name = 'Enter a service name.';
  if (creating && !SERVICE_SLUG_PATTERN.test(form.slug))
    errors.slug = 'Use 3–80 lowercase letters, numbers or underscores, starting with a letter.';
  if (!form.categoryId) errors.categoryId = 'Choose the category this service belongs to.';
  if (!form.description.trim()) errors.description = 'Describe what the service includes.';
  if (form.pricingType === 'fixed' && !(Number(form.price) >= 0 && form.price.trim() !== ''))
    errors.price = 'Enter the starting price.';
  const minutes = Number(form.duration);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440)
    errors.duration = 'Enter a duration between 1 and 1440 minutes.';
  if (!form.unit.trim()) errors.unit = 'Enter what the price is per, such as visit or hour.';
  return errors;
}

export const ServiceFields: React.FC<{
  form: ServiceForm;
  errors: Record<string, string>;
  categories: ManagementCategory[];
  creating: boolean;
  slugTouched?: boolean;
  onChange: (patch: Partial<ServiceForm>) => void;
  onSlugTouched?: () => void;
  onUploading?: (busy: boolean) => void;
}> = ({ form, errors, categories, creating, slugTouched, onChange, onSlugTouched, onUploading }) => (
  <div className="space-y-5">
    <Field label="Name" htmlFor="service-name" error={errors.name}>
      <input
        id="service-name"
        value={form.name}
        aria-invalid={Boolean(errors.name)}
        placeholder="e.g. Home Cleaning"
        onChange={(e) =>
          onChange({
            name: e.target.value,
            ...(creating && !slugTouched ? { slug: slugify(e.target.value, '_') } : {}),
          })
        }
        className={inputClass}
      />
    </Field>
    <WebAddressField
      id="service-slug"
      prefix="/services/"
      value={form.slug}
      locked={!creating}
      error={errors.slug}
      hint="Filled in from the name. You can change it now, but not after the service is created."
      onChange={(v) => {
        onSlugTouched?.();
        onChange({ slug: v.toLowerCase() });
      }}
    />
    <Field label="Category" htmlFor="service-category" error={errors.categoryId}>
      <select
        id="service-category"
        value={form.categoryId}
        aria-invalid={Boolean(errors.categoryId)}
        onChange={(e) => onChange({ categoryId: e.target.value })}
        className={inputClass}
      >
        <option value="">Choose a category</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
            {c.is_active ? '' : ' (hidden)'}
          </option>
        ))}
      </select>
    </Field>
    <Field
      label="Description"
      htmlFor="service-description"
      error={errors.description}
      hint="What's included, in a sentence or two. Shown on the service page."
    >
      <textarea
        id="service-description"
        rows={3}
        value={form.description}
        aria-invalid={Boolean(errors.description)}
        onChange={(e) => onChange({ description: e.target.value })}
        className={textareaClass}
      />
    </Field>
    <Field label="Detailed description" htmlFor="service-detail-description" optional hint="Extra detail shown on the service page. Leave blank until verified.">
      <textarea id="service-detail-description" rows={4} value={form.detailDescription} onChange={(e) => onChange({ detailDescription: e.target.value })} className={textareaClass} />
    </Field>
    <Field label="Suitable for" htmlFor="service-suitable-for" optional>
      <textarea id="service-suitable-for" rows={2} value={form.suitableFor} onChange={(e) => onChange({ suitableFor: e.target.value })} className={textareaClass} />
    </Field>
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Requirements" htmlFor="service-requirements" optional>
        <textarea id="service-requirements" rows={2} value={form.requirements} onChange={(e) => onChange({ requirements: e.target.value })} className={textareaClass} />
      </Field>
      <Field label="Exclusions" htmlFor="service-exclusions" optional>
        <textarea id="service-exclusions" rows={2} value={form.exclusions} onChange={(e) => onChange({ exclusions: e.target.value })} className={textareaClass} />
      </Field>
    </div>
    <ImageUploadField
      label="Image"
      value={form.image}
      onChange={(image) => onChange({ image })}
      onBusyChange={onUploading}
      error={errors.image}
    />
    <fieldset>
      <legend className="text-[13px] font-semibold text-slate-800">Pricing</legend>
      <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
        {(
          [
            ['fixed', 'Starting price', 'Customers see a price from the start.'],
            ['quotation', 'Quote after review', 'You confirm the price after reviewing the request.'],
          ] as const
        ).map(([value, title, body]) => (
          <label
            key={value}
            className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#142B4A]/25 ${form.pricingType === value ? 'border-[#142B4A] bg-[#F3F6FA]' : 'border-slate-300 hover:border-slate-400'}`}
          >
            <input
              type="radio"
              name="service-pricing"
              value={value}
              checked={form.pricingType === value}
              onChange={() => onChange({ pricingType: value })}
              className="mt-0.5 accent-[#142B4A]"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-800">{title}</span>
              <span className="mt-0.5 block text-xs leading-5 text-slate-500">{body}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
    <div className="grid gap-5 sm:grid-cols-3">
      {form.pricingType === 'fixed' ? (
        <Field label="Starting price (ETB)" htmlFor="service-price" error={errors.price}>
          <input
            id="service-price"
            type="number"
            min="0"
            step="1"
            inputMode="decimal"
            value={form.price}
            aria-invalid={Boolean(errors.price)}
            onChange={(e) => onChange({ price: e.target.value })}
            className={inputClass}
          />
        </Field>
      ) : null}
      <Field label="Price per" htmlFor="service-unit" error={errors.unit}>
        <input
          id="service-unit"
          list="service-unit-options"
          value={form.unit}
          aria-invalid={Boolean(errors.unit)}
          onChange={(e) => onChange({ unit: e.target.value })}
          className={inputClass}
        />
        <datalist id="service-unit-options">
          {['visit', 'hour', 'day', 'week', 'month'].map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
      </Field>
      <Field label="Typical duration (min)" htmlFor="service-duration" error={errors.duration}>
        <input
          id="service-duration"
          type="number"
          min="1"
          max="1440"
          step="1"
          value={form.duration}
          aria-invalid={Boolean(errors.duration)}
          onChange={(e) => onChange({ duration: e.target.value })}
          className={inputClass}
        />
      </Field>
    </div>
  </div>
);
