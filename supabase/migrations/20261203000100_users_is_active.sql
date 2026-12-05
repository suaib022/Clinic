-- Account activation switch. Inactive users are blocked at sign-in and by requireRole (app layer).
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
