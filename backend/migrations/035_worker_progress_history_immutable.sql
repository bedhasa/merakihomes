-- Keep worker progress as durable audit history under ordinary table writes.
CREATE FUNCTION prevent_worker_progress_history_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'worker_progress_history is append-only'
    USING ERRCODE = '55000';
  RETURN NULL;
END;
$$;

CREATE TRIGGER worker_progress_history_immutable
BEFORE UPDATE OR DELETE ON worker_progress_history
FOR EACH ROW EXECUTE FUNCTION prevent_worker_progress_history_mutation();

CREATE TRIGGER worker_progress_history_no_truncate
BEFORE TRUNCATE ON worker_progress_history
FOR EACH STATEMENT EXECUTE FUNCTION prevent_worker_progress_history_mutation();
