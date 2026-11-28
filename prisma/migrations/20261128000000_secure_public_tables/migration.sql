-- Reviews were created after the baseline RLS migration and were exposed through
-- Supabase's default API grants. Keep them server-only and deny direct API access.
ALTER TABLE public.resenas ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.resenas FROM anon, authenticated;
