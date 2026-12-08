import { Address, beginCell } from '@ton/core';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { COMMUNITY_CHAT, MINI_APP_URL } from './bot';
import { readPlayer } from './lumi-identity.server';
import { telegramCall } from './lumi-bot.server';
import { manualPaymentComment, manualPaymentTon, type ManualPaymentKind } from './manual-requests';
import { PAYMENT_ADDRESS } from './payments';
import { findConfirmedTonPayment, type TonConfirmationContext } from './ton-confirmation.server';
import { notificationAction, notificationPhase } from './request-notification';
import { requestRecipients } from './request-recipients';
import { SERVERS } from './mining';

function normalizeWallet(wallet: string) {
  return Address.parse(wallet).toRawString();
}

function paymentTransaction(id: string, tonNano: number) {
  const comment = manualPaymentComment(id);
  return {
    validUntil: Math.floor(Date.now() / 1000) + 600,
    messages: [{
      address: PAYMENT_ADDRESS,
      amount: String(tonNano),
      payload: beginCell().storeUint(0, 32).storeStringTail(comment).endCell().toBoc().toString('base64'),
    }],
  };
}

async function requestDetails(id: string) {
  const { data, error } = await supabaseAdmin
    .from('lumi_manual_requests')
    .select('*')
    .eq('id', id)
    .single();
  if (error || !data) throw new Error('Request not found.');
  return data;
}

/** Notify the community owner and any previously verified Telegram admins. */
async function deliverAdminNotification(id: string) {
  const request = await requestDetails(id);
  const phase = notificationPhase(request.kind, request.status);
  if (!phase) return 0;
  const { data: player } = await supabaseAdmin.from('lumi_players').select('first_name').eq('id', request.player_id).single();
  const { data: roles, error: rolesError } = await supabaseAdmin.from('lumi_telegram_roles').select('user_id').eq('role', 'admin');
  if (rolesError) throw new Error('Could not load request administrators.');
  let communityAdmins: unknown = null;
  try {
    communityAdmins = await telegramCall('getChatAdministrators', { chat_id: COMMUNITY_CHAT });
  } catch {
    // The stored request remains available in /101 even if Telegram lookup fails.
  }
  const recipients = requestRecipients((roles ?? []).map(role => role.user_id), communityAdmins);
  if (!recipients.length) throw new Error('No verified administrator can receive this request.');
  const horse = SERVERS.find(item => item.id === request.server_id);
  const subject = request.kind === 'withdrawal'
    ? `Withdrawal: ${request.amount} ${request.asset}`
    : request.kind === 'horse'
      ? `Horse delivery: ${horse?.name ?? request.server_id}`
      : 'Wallet verification fee paid';
  const lines = [
    'New STONE manual request',
    subject,
    `Player: ${player?.first_name || 'Telegram player'} (${request.player_id})`,
    `Request: ${request.id}`,
    `Status: ${request.status}`,
    request.ton_nano ? `Payment: ${request.ton_nano / 1e9} TON` : '',
    request.wallet_address ? `Wallet: ${request.wallet_address}` : '',
    request.charge_id ? `TON event: ${request.charge_id}` : '',
    notificationAction(phase, request.kind),
  ].filter(Boolean);
  let sent = 0, deliveryFailures = 0;
  for (const chatId of recipients) {
    const { data: claim, error: claimError } = await supabaseAdmin.rpc('lumi_claim_request_notification', {
      p_request: id, p_phase: phase, p_recipient: chatId,
    });
    if (claimError) throw new Error('Could not reserve the request notification.');
    if (!claim) continue;
    try {
      await telegramCall('sendMessage', {
        chat_id: chatId,
        text: lines.join('\n'),
        reply_markup: { inline_keyboard: [[{ text: 'Open admin requests', web_app: { url: `${MINI_APP_URL}/101` } }]] },
      });
      await supabaseAdmin.from('lumi_request_notifications').update({ sent_at: new Date().toISOString() })
        .eq('request_id', id).eq('phase', phase).eq('recipient_id', chatId).eq('claim_token', claim);
      sent += 1;
    } catch (error) {
      deliveryFailures += 1;
      console.error('Manual request Telegram delivery failed', error instanceof Error ? error.message : 'Delivery failed');
      await supabaseAdmin.from('lumi_request_notifications').update({ claimed_at: null, claim_token: null })
        .eq('request_id', id).eq('phase', phase).eq('recipient_id', chatId).eq('claim_token', claim).is('sent_at', null);
    }
  }
  if (deliveryFailures) throw new Error('Some administrator notifications remain pending.');
  return sent;
}

export async function notifyAdmins(id: string) {
  try { return await deliverAdminNotification(id); }
  catch (error) {
    console.error('Manual request notification remains pending', error instanceof Error ? error.message : 'Delivery failed');
    return 0;
  }
}

export async function createManualPayment(playerId: number, kind: ManualPaymentKind, serverId: string | undefined, wallet: string) {
  const walletAddress = normalizeWallet(wallet);
  const { state } = await readPlayer(playerId);
  if (kind === 'fee' && state.feePaid) throw new Error('Your wallet verification is already confirmed.');
  if (kind === 'horse' && state.serverPurchases.some(item => item.serverId === serverId)) throw new Error('This horse is already in your account.');
  if (kind === 'horse' && !serverId) throw new Error('Choose a horse first.');
  let query = supabaseAdmin
    .from('lumi_manual_requests')
    .select('*')
    .eq('player_id', playerId)
    .eq('kind', kind)
    .in('status', ['pending', 'paid'])
    .order('created_at', { ascending: false })
    .limit(1);
  if (kind === 'horse') query = query.eq('server_id', serverId ?? '');
  const { data: existing, error: existingError } = await query.maybeSingle();
  if (existingError) throw new Error('Could not check the existing payment.');
  // Reconcile before offering a second wallet approval, even when recording
  // the first submission failed or the player closed Telegram immediately.
  if (existing) {
    const verified = await verifyManualPayment(playerId, existing.id);
    if (verified.status !== 'pending') {
      return { id: existing.id, status: verified.status, submitted: true, transaction: null };
    }
    if (existing.submitted_at) throw new Error('Your transfer is awaiting TON confirmation. Check payment instead of paying again.');
  }
  const tonNano = Math.round(manualPaymentTon(kind, serverId) * 1e9);
  const request = existing ?? await (async () => {
    const { data, error } = await supabaseAdmin.from('lumi_manual_requests').insert({
      player_id: playerId,
      kind,
      server_id: kind === 'horse' ? serverId ?? null : null,
      wallet_address: walletAddress,
      ton_nano: tonNano,
    }).select('*').single();
    if (error || !data) throw new Error('Could not create the payment request.');
    return data;
  })();
  if (kind === 'horse') await notifyAdmins(request.id);
  return {
    id: request.id,
    status: request.status,
    submitted: request.submitted_at !== null,
    transaction: request.status === 'pending' && request.ton_nano ? paymentTransaction(request.id, request.ton_nano) : null,
  };
}

export async function markManualPaymentSubmitted(playerId: number, requestId: string, reference: string) {
  const { error } = await supabaseAdmin.from('lumi_manual_requests').update({
    submitted_at: new Date().toISOString(),
    wallet_reference: reference,
  }).eq('id', requestId).eq('player_id', playerId).eq('status', 'pending').is('submitted_at', null);
  if (error) throw new Error('Could not save the wallet submission. Check the request before paying again.');
  return { ok: true };
}

/** `tolerant` keeps a player's check pending, instead of failing, while TON providers are busy. */
export async function verifyManualPayment(playerId: number, requestId: string, context?: TonConfirmationContext, tolerant = false) {
  const request = await requestDetails(requestId);
  if (request.player_id !== playerId) throw new Error('Request not found.');
  if (request.status === 'paid' || request.status === 'completed') {
    if (request.status === 'paid') await notifyAdmins(request.id);
    return { status: request.status };
  }
  if (request.status !== 'pending' || !request.ton_nano || request.kind === 'withdrawal') throw new Error('This request is not awaiting payment.');
  const destination = Address.parse(PAYMENT_ADDRESS).toRawString();
  const after = Math.floor(new Date(request.created_at).getTime() / 1000) - 30;
  const comment = manualPaymentComment(request.id);
  let charge: string | null;
  try {
    charge = await findConfirmedTonPayment(destination, request.ton_nano, comment, after, context);
  } catch (cause) {
    if (!tolerant) throw cause;
    console.error('TON confirmation delayed', cause instanceof Error ? cause.message : 'Check failed');
    return { status: 'pending' };
  }
  if (!charge) return { status: 'pending' };
  const { data: saved, error } = await supabaseAdmin.rpc('lumi_confirm_manual_payment', {
    p_request: request.id,
    p_player: playerId,
    p_charge: charge,
  });
  if (error || !saved) throw new Error('Could not confirm this payment. Try again without making another transfer.');
  await notifyAdmins(request.id);
  return { status: 'paid' };
}

export async function listManualRequests(playerId: number) {
  await reconcileManualRequests(playerId);
  const { data, error } = await supabaseAdmin.from('lumi_manual_requests').select('*').eq('player_id', playerId).order('created_at', { ascending: false }).limit(30);
  if (error) throw new Error('Could not load your requests.');
  return data ?? [];
}

/** Bounded retries: a verified payment queues delivery, never performs fulfillment. */
export async function reconcileManualRequests(playerId?: number) {
  let query = supabaseAdmin.from('lumi_manual_requests').select('*')
    .in('status', ['pending', 'requested']).order('updated_at').limit(10);
  if (playerId !== undefined) query = query.eq('player_id', playerId);
  const { data: requests, error } = await query;
  if (error) throw new Error('Could not load pending manual requests.');
  let paidQuery = supabaseAdmin.from('lumi_manual_requests').select('*')
    .eq('status', 'paid').order('created_at', { ascending: false }).limit(10);
  if (playerId !== undefined) paidQuery = paidQuery.eq('player_id', playerId);
  const { data: paidRequests, error: paidError } = await paidQuery;
  if (paidError) throw new Error('Could not load payment notification retries.');
  const context: TonConfirmationContext = {
    after: Math.min(Math.floor(Date.now() / 1000), ...(requests ?? []).map(request => Math.floor(new Date(request.created_at).getTime() / 1000) - 30)),
    responses: new Map(),
  };
  let checked = 0, confirmed = 0, notified = 0, failed = 0;
  for (const request of [...(requests ?? []), ...(paidRequests ?? [])]) {
    try {
      // A player's screen confirms its own payment directly; only the admin refresh and scheduled job scan every pending one.
      const followed = playerId === undefined;
      if (followed && request.status === 'pending' && (request.kind === 'fee' || request.kind === 'horse')) {
        const result = await verifyManualPayment(request.player_id, request.id, context);
        checked += 1;
        if (result.status === 'paid' || result.status === 'completed') confirmed += 1;
      }
    } catch (cause) {
      failed += 1;
      console.error('Manual request reconciliation remains pending', cause instanceof Error ? cause.message : 'Check failed');
    }
    try { notified += await deliverAdminNotification(request.id); }
    catch (cause) {
      failed += 1;
      console.error('Manual request notification retry failed', cause instanceof Error ? cause.message : 'Delivery failed');
    }
    // Rotate the bounded batch without overwriting a concurrent payment or fulfillment.
    if (request.status === 'pending' || request.status === 'requested') {
      await supabaseAdmin.from('lumi_manual_requests').update({ updated_at: new Date().toISOString() })
        .eq('id', request.id).eq('status', request.status);
    }
  }
  return { checked, confirmed, notified, failed };
}

export async function requestWithdrawal(playerId: number, asset: 'X' | 'GRAM', wallet: string) {
  const walletAddress = normalizeWallet(wallet);
  const { data: id, error } = await supabaseAdmin.rpc('lumi_request_withdrawal', {
    p_player: playerId,
    p_asset: asset,
    p_wallet: walletAddress,
  });
  if (error || !id) throw new Error(error?.message || 'Could not create the withdrawal request.');
  await notifyAdmins(id);
  return { id, status: 'requested' as const };
}

export async function finishManualRequest(requestId: string, resolution: 'complete' | 'reject') {
  const { data: saved, error } = await supabaseAdmin.rpc('lumi_finish_manual_request', {
    p_request: requestId,
    p_resolution: resolution,
  });
  if (error || !saved) throw new Error('The request could not be updated. Refresh and check its current status.');
  const request = await requestDetails(requestId);
  try {
    await telegramCall('sendMessage', {
      chat_id: request.player_id,
      text: resolution === 'complete'
        ? request.kind === 'horse' ? 'Your STONE horse delivery has been marked completed.' : 'Your STONE withdrawal has been marked completed.'
        : 'Your withdrawal request was rejected and the reserved balance was returned.',
      reply_markup: { inline_keyboard: [[{ text: 'Open STONE', web_app: { url: MINI_APP_URL } }]] },
    });
  } catch {
    // The database status is authoritative if a player has blocked the bot.
  }
  return { ok: true };
}
