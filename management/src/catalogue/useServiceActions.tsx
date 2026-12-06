import React, { useState } from 'react';
import { ApiError, deleteManagementService, ManagementService, saveManagementService } from '@shared/api';
import { ConfirmDialog } from '../ConfirmDialog';
import { errorText, plural, toast } from './kit';

type Dialog =
  | { kind: 'delete'; service: ManagementService }
  | { kind: 'booked'; service: ManagementService }
  | { kind: 'needs-package'; service: ManagementService }
  | null;

/**
 * Hide / show / delete for a service, with the same dialogs and messages on the list and the service page.
 * `onChanged` runs after a visibility change or delete; `onAddPackage` opens the service's packages.
 */
export function useServiceActions({
  onChanged,
  onDeleted,
  onAddPackage,
}: {
  onChanged: () => void;
  onDeleted?: (service: ManagementService) => void;
  onAddPackage: (service: ManagementService) => void;
}) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);

  const setVisible = async (service: ManagementService, visible: boolean) => {
    if (visible && (service.package_count ?? 0) === 0) {
      setDialog({ kind: 'needs-package', service });
      return;
    }
    setBusy(true);
    try {
      await saveManagementService({ ...service, is_active: visible });
      toast(visible ? `${service.name} is now visible to customers` : `${service.name} is now hidden from customers`);
      setDialog(null);
      onChanged();
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (service: ManagementService) => {
    setBusy(true);
    try {
      await deleteManagementService(service.id);
      toast(`${service.name} deleted`);
      setDialog(null);
      (onDeleted || onChanged)(service);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setDialog({ kind: 'booked', service });
      else {
        toast(errorText(e), 'error');
        setDialog(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const close = () => setDialog(null);
  let element: React.ReactNode = null;
  if (dialog?.kind === 'delete') {
    const s = dialog.service;
    const packages = s.package_count ?? 0;
    element = (
      <ConfirmDialog
        open
        title={`Delete ${s.name}?`}
        body={
          <>
            <p>
              This permanently removes the service
              {packages ? `, its ${plural(packages, 'visible package')}` : ''} and its booking questions. This
              can&apos;t be undone.
            </p>
            <p className="mt-2">A service that has been booked can&apos;t be deleted. You can hide it instead.</p>
          </>
        }
        confirmLabel="Delete service"
        danger
        busy={busy}
        busyLabel="Deleting…"
        onCancel={close}
        onConfirm={() => void remove(s)}
      />
    );
  } else if (dialog?.kind === 'booked') {
    const s = dialog.service;
    element = (
      <ConfirmDialog
        open
        title={`${s.name} can't be deleted`}
        body={
          s.is_active
            ? 'Customers have booked this service, and its bookings need it. Hide it instead to stop new bookings.'
            : 'Customers have booked this service, and its bookings need it. It is already hidden, so customers cannot book it.'
        }
        confirmLabel={s.is_active ? 'Hide service' : ''}
        busy={busy}
        busyLabel="Hiding…"
        onCancel={close}
        onConfirm={() => void setVisible(s, false)}
      />
    );
  } else if (dialog?.kind === 'needs-package') {
    const s = dialog.service;
    element = (
      <ConfirmDialog
        open
        title="Add a package first"
        body={`Customers book ${s.name} by choosing a package. Add at least one visible package, then show the service.`}
        confirmLabel="Add a package"
        onCancel={close}
        onConfirm={() => {
          close();
          onAddPackage(s);
        }}
      />
    );
  }

  return {
    busy,
    dialog: element,
    requestDelete: (service: ManagementService) => setDialog({ kind: 'delete', service }),
    setVisible: (service: ManagementService, visible: boolean) => void setVisible(service, visible),
  };
}
