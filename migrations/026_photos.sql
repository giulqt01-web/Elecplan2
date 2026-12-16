BEGIN;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES ('chantier-photos','chantier-photos',false,10485760,ARRAY['image/jpeg','image/png','image/webp']) ON CONFLICT(id) DO NOTHING;
CREATE POLICY "ep_photos_select" ON storage.objects FOR SELECT TO authenticated USING (bucket_id='chantier-photos' AND (storage.foldername(name))[1]=auth.uid()::text AND EXISTS (SELECT 1 FROM public.chantiers c WHERE c.id::text=(storage.foldername(name))[2] AND c.user_id=auth.uid()));
CREATE POLICY "ep_photos_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='chantier-photos' AND (storage.foldername(name))[1]=auth.uid()::text AND EXISTS (SELECT 1 FROM public.chantiers c WHERE c.id::text=(storage.foldername(name))[2] AND c.user_id=auth.uid()) AND (storage.foldername(name))[3] IN ('avant','pendant','apres'));
CREATE POLICY "ep_photos_delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id='chantier-photos' AND (storage.foldername(name))[1]=auth.uid()::text AND EXISTS (SELECT 1 FROM public.chantiers c WHERE c.id::text=(storage.foldername(name))[2] AND c.user_id=auth.uid()));
COMMIT;
