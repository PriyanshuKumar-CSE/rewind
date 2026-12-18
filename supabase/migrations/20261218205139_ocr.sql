-- Text recognition (OCR) for scans and images runs in the student's browser
-- (ADR 0001). ocr_model records which recognizer last tried a resource, so a
-- scan with no readable text is not retried on every visit; a different
-- recognizer version, or reprocessing the file, clears it.
alter table public.resources
  add column ocr_model text check (char_length(ocr_model) between 1 and 100);

comment on column public.resources.ocr_model is
  'Recognizer that last ran OCR on this resource; null when not yet tried.';
