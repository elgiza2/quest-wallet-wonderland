CREATE OR REPLACE FUNCTION public.lumi_request_withdrawal(p_player bigint, p_asset text, p_wallet text)
RETURNS uuid LANGUAGE plpgsql SET search_path TO public AS $function$
DECLARE s jsonb; available numeric; request_id uuid; balance_key text;
BEGIN
  IF p_asset NOT IN ('X','GRAM') OR length(p_wallet)<20 OR length(p_wallet)>120 THEN RAISE EXCEPTION 'Invalid withdrawal details'; END IF;
  balance_key := CASE p_asset WHEN 'X' THEN 'coins' ELSE 'gram' END;
  SELECT state INTO s FROM public.lumi_players WHERE id=p_player FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown player'; END IF;
  IF coalesce((s->>'feePaid')::boolean,false) IS NOT TRUE THEN RAISE EXCEPTION 'Wallet verification required'; END IF;
  IF coalesce(jsonb_array_length(coalesce(s->'serverPurchases','[]'::jsonb)),0)<1 THEN RAISE EXCEPTION 'Horse ownership required'; END IF;
  IF EXISTS (SELECT 1 FROM public.lumi_manual_requests WHERE player_id=p_player AND kind='withdrawal' AND status='requested') THEN RAISE EXCEPTION 'A withdrawal is already pending'; END IF;
  available := coalesce((s->>balance_key)::numeric,0);
  IF available::text IN ('NaN','Infinity','-Infinity') OR (p_asset='X' AND available<150) OR (p_asset='GRAM' AND available<=0) THEN RAISE EXCEPTION 'Insufficient withdrawal balance'; END IF;
  INSERT INTO public.lumi_manual_requests(player_id,kind,status,asset,amount,wallet_address) VALUES(p_player,'withdrawal','requested',p_asset,available,p_wallet) RETURNING id INTO request_id;
  s := jsonb_set(s,ARRAY[balance_key],to_jsonb(0::numeric));
  UPDATE public.lumi_players SET state=s,version=version+1 WHERE id=p_player;
  RETURN request_id;
END $function$;
REVOKE EXECUTE ON FUNCTION public.lumi_request_withdrawal(bigint,text,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.lumi_request_withdrawal(bigint,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.lumi_finish_manual_request(p_request uuid, p_resolution text)
RETURNS boolean LANGUAGE plpgsql SET search_path TO public AS $function$
DECLARE r public.lumi_manual_requests; s jsonb; purchases jsonb; purchase jsonb; balance_key text;
BEGIN
  IF p_resolution NOT IN ('complete','reject') THEN RETURN false; END IF;
  SELECT * INTO r FROM public.lumi_manual_requests WHERE id=p_request FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF p_resolution='complete' THEN
    IF r.kind='horse' AND r.status='paid' AND r.server_id IS NOT NULL THEN
      SELECT state INTO s FROM public.lumi_players WHERE id=r.player_id FOR UPDATE;
      purchases := coalesce(s->'serverPurchases','[]'::jsonb);
      IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(purchases) item WHERE item->>'serverId'=r.server_id) THEN
        purchase := jsonb_build_object('serverId',r.server_id,'boc',coalesce(r.charge_id,r.id::text),'submittedAt',(extract(epoch FROM r.created_at)*1000)::bigint);
        s := jsonb_set(s,'{serverPurchases}',purchases||jsonb_build_array(purchase));
        UPDATE public.lumi_players SET state=s,version=version+1 WHERE id=r.player_id;
      END IF;
    ELSIF NOT (r.kind='withdrawal' AND r.status='requested') THEN RETURN false;
    END IF;
    UPDATE public.lumi_manual_requests SET status='completed',fulfilled_at=now() WHERE id=p_request;
    RETURN true;
  END IF;
  IF r.kind<>'withdrawal' OR r.status<>'requested' THEN RETURN false; END IF;
  IF r.asset NOT IN ('X','GRAM') THEN RETURN false; END IF;
  balance_key := CASE r.asset WHEN 'X' THEN 'coins' ELSE 'gram' END;
  SELECT state INTO s FROM public.lumi_players WHERE id=r.player_id FOR UPDATE;
  s := jsonb_set(s,ARRAY[balance_key],to_jsonb(coalesce((s->>balance_key)::numeric,0)+r.amount));
  UPDATE public.lumi_players SET state=s,version=version+1 WHERE id=r.player_id;
  UPDATE public.lumi_manual_requests SET status='rejected',fulfilled_at=now() WHERE id=p_request;
  RETURN true;
END $function$;
REVOKE EXECUTE ON FUNCTION public.lumi_finish_manual_request(uuid,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.lumi_finish_manual_request(uuid,text) TO service_role;
CREATE TABLE public.lumi_request_notifications (
 request_id uuid NOT NULL REFERENCES public.lumi_manual_requests(id) ON DELETE CASCADE,
 phase text NOT NULL CHECK (phase IN ('created','paid','requested')),
 recipient_id bigint NOT NULL,
 claim_token uuid,
 claimed_at timestamptz,
 sent_at timestamptz,
 PRIMARY KEY(request_id,phase,recipient_id)
);
GRANT ALL ON public.lumi_request_notifications TO service_role;
ALTER TABLE public.lumi_request_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY request_notifications_service_only ON public.lumi_request_notifications FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE FUNCTION public.lumi_claim_request_notification(p_request uuid,p_phase text,p_recipient bigint)
RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$
DECLARE token uuid := gen_random_uuid(); result uuid;
BEGIN
 IF NOT EXISTS (SELECT 1 FROM lumi_manual_requests WHERE id=p_request AND ((p_phase='created' AND kind='horse' AND status='pending') OR (p_phase='paid' AND kind IN ('horse','fee') AND status='paid') OR (p_phase='requested' AND kind='withdrawal' AND status='requested'))) THEN RETURN NULL; END IF;
 INSERT INTO lumi_request_notifications(request_id,phase,recipient_id,claim_token,claimed_at) VALUES(p_request,p_phase,p_recipient,token,now())
 ON CONFLICT(request_id,phase,recipient_id) DO UPDATE SET claim_token=EXCLUDED.claim_token,claimed_at=EXCLUDED.claimed_at
 WHERE lumi_request_notifications.sent_at IS NULL AND (lumi_request_notifications.claimed_at IS NULL OR lumi_request_notifications.claimed_at < now()-interval '2 minutes')
 RETURNING claim_token INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.lumi_claim_request_notification(uuid,text,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.lumi_claim_request_notification(uuid,text,bigint) TO service_role;