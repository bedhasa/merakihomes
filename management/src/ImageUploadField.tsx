import React, { useId, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { ApiError, uploadManagementImage } from '@shared/api';

export const ImageUploadField: React.FC<{
  label: string;
  value: string;
  onChange: (url: string) => void;
  onBusyChange?: (busy: boolean) => void;
  error?: string;
  hint?: string;
}> = ({ label, value, onChange, onBusyChange, error: fieldError, hint }) => {
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [broken, setBroken] = useState(false);
  const fileId = useId();
  const linkId = useId();
  const pick = async (input: HTMLInputElement, file?: File) => {
    if (!file) return;
    if (file.type && !['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      setUploadError('Use a JPEG, PNG or WebP image.');
      input.value = '';
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setUploadError('Choose an image under 12 MB. It is compressed before upload.');
      input.value = '';
      return;
    }
    const previous = value;
    setBusy(true);
    onBusyChange?.(true);
    setUploadError('');
    try {
      setBroken(false);
      onChange(await uploadManagementImage(file));
    } catch (e) {
      onChange(previous);
      setUploadError(e instanceof ApiError ? e.message : 'The image could not be uploaded. Try again.');
    } finally {
      setBusy(false);
      onBusyChange?.(false);
      input.value = '';
    }
  };
  const message = uploadError || fieldError;
  return (
    <div>
      <p className="text-[13px] font-semibold text-slate-800">{label}</p>
      <div
        className={`mt-1.5 flex items-center gap-4 rounded-lg border p-3 ${message ? 'border-red-400' : 'border-slate-300'}`}
      >
        <div className="grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-md bg-slate-100">
          {value && !broken ? (
            <img src={value} alt="" className="h-full w-full object-cover" onError={() => setBroken(true)} />
          ) : (
            <ImagePlus size={22} className="text-slate-400" aria-hidden />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            <label
              htmlFor={fileId}
              className={`inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-within:ring-2 focus-within:ring-[#142B4A]/30 ${busy ? 'pointer-events-none opacity-50' : ''}`}
            >
              {busy ? 'Uploading…' : value ? 'Replace image' : 'Upload image'}
              <input
                id={fileId}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={busy}
                onChange={(e) => void pick(e.currentTarget, e.currentTarget.files?.[0])}
              />
            </label>
            {value && !busy ? (
              <button
                type="button"
                onClick={() => {
                  setBroken(false);
                  onChange('');
                }}
                className="min-h-9 rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Remove
              </button>
            ) : null}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {broken ? 'This image link does not load. Upload a file or use another link.' : hint || 'JPEG, PNG or WebP, up to 12 MB.'}
          </p>
        </div>
      </div>
      {message ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
          {message}
        </p>
      ) : null}
      <details className="mt-2">
        <summary className="cursor-pointer text-xs font-semibold text-slate-600">Use an image link instead</summary>
        <label htmlFor={linkId} className="sr-only">
          Image link
        </label>
        <input
          id={linkId}
          type="url"
          inputMode="url"
          value={value}
          onChange={(e) => {
            setBroken(false);
            onChange(e.target.value);
          }}
          placeholder="https://…"
          className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-[#142B4A] focus:ring-2 focus:ring-[#142B4A]/15"
        />
      </details>
    </div>
  );
};
