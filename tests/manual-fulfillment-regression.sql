-- All fixture changes are rolled back; no real player or payment is touched.
DO $test$
DECLARE player bigint := -9000000000000002; horse uuid; withdrawal uuid; s jsonb;
BEGIN
  IF EXISTS (SELECT 1 FROM public.lumi_players WHERE id=player) THEN RAISE EXCEPTION 'Fixture already exists'; END IF;
  BEGIN
    INSERT INTO public.lumi_players(id,first_name,state) VALUES(player,'Rollback-only fulfillment test','{"coins":150,"gram":2.5,"feePaid":true,"serverPurchases":[]}'::jsonb);
    INSERT INTO public.lumi_manual_requests(player_id,kind,server_id,ton_nano,wallet_address) VALUES(player,'horse','server-1',1000000000,'0:9146647914d40d18f42a4fea65fe335d1d6cff3283d4f38b857fd4574fb05dc5') RETURNING id INTO horse;
    IF public.lumi_finish_manual_request(horse,'complete') IS DISTINCT FROM false THEN RAISE EXCEPTION 'Unpaid horse delivered'; END IF;
    IF public.lumi_confirm_manual_payment(horse,player,'rollback-only-horse-proof') IS DISTINCT FROM true THEN RAISE EXCEPTION 'Payment confirmation failed'; END IF;
    SELECT state INTO s FROM public.lumi_players WHERE id=player;
    IF jsonb_array_length(s->'serverPurchases') <> 0 THEN RAISE EXCEPTION 'Payment automatically delivered horse'; END IF;
    IF public.lumi_finish_manual_request(horse,'complete') IS DISTINCT FROM true THEN RAISE EXCEPTION 'Manual horse delivery failed'; END IF;
    SELECT state INTO s FROM public.lumi_players WHERE id=player;
    IF s->'serverPurchases'->0->>'serverId' IS DISTINCT FROM 'server-1' THEN RAISE EXCEPTION 'Manual delivery not recorded'; END IF;
    withdrawal := public.lumi_request_withdrawal(player,'X','0:9146647914d40d18f42a4fea65fe335d1d6cff3283d4f38b857fd4574fb05dc5');
    IF NOT EXISTS (SELECT 1 FROM public.lumi_manual_requests WHERE id=withdrawal AND status='requested' AND amount=150 AND fulfilled_at IS NULL) THEN RAISE EXCEPTION 'Withdrawal did not wait for manual transfer'; END IF;
    IF public.lumi_finish_manual_request(withdrawal,'reject') IS DISTINCT FROM true THEN RAISE EXCEPTION 'Refund failed'; END IF;
    IF public.lumi_finish_manual_request(withdrawal,'reject') IS DISTINCT FROM false THEN RAISE EXCEPTION 'Duplicate refund'; END IF;
    SELECT state INTO s FROM public.lumi_players WHERE id=player;
    IF (s->>'coins')::numeric <> 150 OR (s->>'gram')::numeric <> 2.5 THEN RAISE EXCEPTION 'Wrong refund balance'; END IF;
    RAISE EXCEPTION USING ERRCODE='ZT002', MESSAGE='rollback test fixtures';
  EXCEPTION WHEN SQLSTATE 'ZT002' THEN NULL;
  END;
  IF EXISTS (SELECT 1 FROM public.lumi_players WHERE id=player) THEN RAISE EXCEPTION 'Fixture rollback failed'; END IF;
  RAISE NOTICE 'Manual fulfillment and refund checks passed; all fixtures rolled back.';
END $test$;