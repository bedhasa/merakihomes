-- Worker progress is a customer-visible operational timeline, separate from
-- booking item lifecycle and assignment state.
CREATE TABLE worker_progress_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_item_id UUID NOT NULL REFERENCES booking_items(id) ON DELETE RESTRICT,
  worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE RESTRICT,
  booking_assignment_id UUID NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('assigned','on_the_way','arrived','work_started','work_completed')),
  changed_by UUID NOT NULL REFERENCES staff_users(id) ON DELETE RESTRICT,
  staff_name TEXT NOT NULL,
  staff_email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY(booking_item_id,worker_id,booking_assignment_id)
    REFERENCES booking_assignments(booking_item_id,worker_id,id) ON DELETE RESTRICT
);

CREATE INDEX idx_worker_progress_latest
  ON worker_progress_history(booking_item_id,booking_assignment_id,created_at DESC,id DESC);
