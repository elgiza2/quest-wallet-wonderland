import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2, X, ShieldCheck, Send, RefreshCw, CheckCircle2, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AppScreen } from "@/components/gram/AppScreen";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { getWebApp } from "@/lib/telegram";
import {
  adminOverview,
  verifyAdminAccount,
  resolveManualRequest,
  saveAdminTask,
  deleteAdminTask,
  publishDailyPost,
} from "@/lib/lumi-admin.functions";
import type { GramTask } from "@/lib/tasks";
import { COMMUNITY_CHAT } from "@/lib/bot";
import { canResolveManualRequest } from "@/lib/manual-requests";
export const Route = createFileRoute("/101")({
  head: () => ({
    meta: [
      { title: "Admin — STONE" },
      { name: "description", content: "Secure STONE task management and statistics." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Admin — STONE" },
      { property: "og:description", content: "Secure STONE task management and statistics." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});
function AdminPage() {
  const [initData, setInitData] = useState(""),
    [signedIn, setSignedIn] = useState(false),
    [draft, setDraft] = useState<GramTask | null>(null),
    [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const overview = useServerFn(adminOverview),
    save = useServerFn(saveAdminTask),
    remove = useServerFn(deleteAdminTask),
    post = useServerFn(publishDailyPost),
    verifyAccount=useServerFn(verifyAdminAccount),
    resolveRequest=useServerFn(resolveManualRequest);
  useEffect(() => {
    setInitData(getWebApp()?.initData ?? "");
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_event, session) =>
      setSignedIn(Boolean(session)),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  const query = useQuery({
    queryKey: ["lumi-admin", signedIn, Boolean(initData)],
    queryFn: () => overview({ data: { initData } }),
    enabled: signedIn || Boolean(initData),
    retry: false,
    refetchInterval: 30000,
  });
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["lumi-admin"] }),
      client.invalidateQueries({ queryKey: ["lumi-tasks"] }),
    ]);
  };
  const submit = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      await save({ data: { initData, task: draft } });
      setDraft(null);
      await refresh();
      toast.success("Task saved for all users.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save task.");
    } finally {
      setBusy(false);
    }
  };
  const tasks = query.data?.tasks ?? [];
  return (
    <AppScreen>
      <header className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Admin</h1>
        <ShieldCheck className="text-primary" />
      </header>
      {!signedIn && !initData && (
        <section className="space-y-4 py-8">
          <p className="text-muted-foreground">
            Open from Telegram as the {COMMUNITY_CHAT} owner, or sign in with an authorized admin account.
          </p>
          <Button
            variant="outline"
            className="w-full"
            onClick={async () => {
              const result = await lovable.auth.signInWithOAuth("lovable", {
                redirect_uri: window.location.origin + "/101",
              });
              if (result.error) toast.error(result.error.message);
            }}
          >
            <LovableMark /> Continue with Lovable
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={async () => {
              const result = await lovable.auth.signInWithOAuth("google", {
                redirect_uri: window.location.origin + "/101",
              });
              if (result.error) toast.error(result.error.message);
            }}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            Continue with Google
          </Button>
        </section>
      )}
      {query.isLoading && <p role="status">Loading admin…</p>}
      {query.error && (
        <div role="alert" className="space-y-3 py-6">
          <p className="text-destructive">{query.error.message}</p>
          <Button variant="outline" onClick={() => query.refetch()}>
            <RefreshCw /> Retry
          </Button>
        </div>
      )}
      {query.data && (
        <>
          <section className="grid grid-cols-2 gap-4 border-y border-border py-5">
            {[
              { label: "Payments (all time)", value: query.data.stats.paymentsTotal },
              { label: "Payments (24h)", value: query.data.stats.payments24h },
              { label: "Players", value: query.data.stats.players },
              { label: "Tasks", value: tasks.length },
              { label: "Games played", value: query.data.stats.games },
              { label: "Pending payments", value: query.data.stats.pendingPayments },
              { label: "Posts delivered", value: query.data.stats.posts },
              { label: "Confirmed ads", value: query.data.stats.ads },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
                <p className="text-2xl font-bold tabular-nums">{stat.value}</p>
              </div>
            ))}
          </section>
          <div className="flex flex-wrap items-center justify-between gap-3 py-5">
            <p className="text-sm text-muted-foreground">
              {query.data.botLabel} · Bot token{" "}
              {query.data.botConfigured ? "configured" : "missing"}
            </p>
            <Button
              variant="outline"
              disabled={busy || !query.data.botConfigured}
              onClick={async () => {
                setBusy(true);
                try {
                  const result = await post({ data: { initData, launch: true } });
                  toast.success(`${result.sent} sent · ${result.failed} failed`);
                  await refresh();
                } catch (error) {
                  toast.error(String(error));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Send /> Publish post
            </Button>
          </div>
          <section className="border-y border-border py-5 mb-6">
            <h2 className="text-xl font-bold">Account verification</h2>
            <ul className="divide-y divide-border">{query.data.pendingAccounts.map(player=><li key={player.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{player.first_name}</p><p className="text-xs text-muted-foreground">{player.id}</p></div><Button variant="outline" disabled={busy} onClick={async()=>{if(!window.confirm(`Confirm account verification for ${player.first_name}?`))return;setBusy(true);try{await verifyAccount({data:{initData,playerId:player.id}});await refresh();toast.success("Account verified.");}catch(error){toast.error(error instanceof Error?error.message:"Could not verify account.");}finally{setBusy(false);}}}><ShieldCheck/>Verify</Button></li>)}</ul>
            <p className="mt-4 text-sm text-muted-foreground">Ad confirmation · {query.data.adsConfigured?"configured":"Monetag postback setup required"}</p>
          </section>
          <section className="mb-6 border-y border-border py-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Manual requests</h2>
              <Clock className="text-primary" />
            </div>
            {!query.data.manualRequests.length ? <p className="text-sm text-muted-foreground">No horse purchases or withdrawals waiting.</p> : <ul className="space-y-4">{query.data.manualRequests.map(request=><li key={request.id} className="rounded-2xl border border-border p-4">
              <div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{request.kind === "horse" ? "Horse delivery" : "Withdrawal"}</p><p className="mt-1 text-sm text-muted-foreground">{request.player?.first_name || "Telegram player"} · {request.player_id}</p></div><span className="text-xs font-semibold text-primary">{request.status === "paid" ? "Payment confirmed" : request.status === "pending" ? "Awaiting payment" : "Balance reserved"}</span></div>
              <dl className="mt-3 space-y-1 text-sm"><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Details</dt><dd className="text-right font-semibold">{request.kind === "horse" ? request.server_id : `${request.amount} ${request.asset}`}</dd></div>{request.wallet_address && <div><dt className="text-muted-foreground">Wallet</dt><dd className="mt-1 break-all font-mono text-xs">{request.wallet_address}</dd></div>}<div><dt className="text-muted-foreground">Request ID</dt><dd className="break-all font-mono text-xs">{request.id}</dd></div>{request.charge_id && <div><dt className="text-muted-foreground">TON event</dt><dd className="break-all font-mono text-xs">{request.charge_id}</dd></div>}</dl>
              <div className="mt-4 flex gap-2"><Button className="flex-1" disabled={busy || !canResolveManualRequest(request.kind, request.status, "complete")} onClick={async()=>{if(!window.confirm("Confirm that you manually completed this request?"))return;setBusy(true);try{await resolveRequest({data:{initData,requestId:request.id,resolution:"complete"}});await refresh();toast.success("Request marked completed and the player was notified.");}catch(error){toast.error(error instanceof Error?error.message:"Could not update request.");}finally{setBusy(false);}}}><CheckCircle2/>Completed</Button>{request.kind === "withdrawal" && <Button variant="outline" className="flex-1" disabled={busy} onClick={async()=>{if(!window.confirm("Reject this withdrawal and return the reserved balance?"))return;setBusy(true);try{await resolveRequest({data:{initData,requestId:request.id,resolution:"reject"}});await refresh();toast.success("Withdrawal rejected and balance returned.");}catch(error){toast.error(error instanceof Error?error.message:"Could not reject request.");}finally{setBusy(false);}}}>Reject + refund</Button>}</div>
            </li>)}</ul>}
          </section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">Tasks</h2>
            <Button
              onClick={() =>
                setDraft({
                  id: crypto.randomUUID(),
                  title: "",
                  handle: "",
                  url: "",
                  kind: "channel",
                })
              }
            >
              <Plus /> New task
            </Button>
          </div>
          {draft && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
              className="mb-5 space-y-3 rounded-lg border border-border p-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold">
                  {tasks.some((task) => task.id === draft.id) ? "Edit task" : "New task"}
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Close"
                  onClick={() => setDraft(null)}
                >
                  <X />
                </Button>
              </div>
              {(["title", "handle", "url"] as const).map((field) => (
                <label key={field} className="block text-sm">
                  <span className="capitalize text-muted-foreground">{field}</span>
                  <input
                    required={field !== "handle"}
                    type={field === "url" ? "url" : "text"}
                    maxLength={field === "url" ? 2048 : 120}
                    value={draft[field]}
                    onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
                    className="mt-1 h-11 w-full rounded-lg bg-secondary px-3"
                  />
                </label>
              ))}
              <label className="block text-sm">
                Type
                <select
                  value={draft.kind}
                  onChange={(event) =>
                    setDraft({ ...draft, kind: event.target.value as GramTask["kind"] })
                  }
                  className="mt-1 h-11 w-full rounded-lg bg-secondary px-3"
                >
                  <option value="channel">Channel</option>
                  <option value="group">Group</option>
                  <option value="app">App</option>
                </select>
              </label>
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? "Saving…" : "Save task"}
              </Button>
            </form>
          )}
          <ul className="divide-y divide-border">
            {tasks.map((task) => (
              <li key={task.id} className="flex items-center gap-3 py-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{task.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {task.handle} · {task.kind}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${task.title}`}
                  onClick={() => setDraft({ ...task, kind: task.kind as GramTask["kind"] })}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  aria-label={`Delete ${task.title}`}
                  onClick={async () => {
                    if (!window.confirm(`Delete ${task.title}?`)) return;
                    setBusy(true);
                    try {
                      await remove({ data: { initData, id: task.id } });
                      await refresh();
                    } catch (error) {
                      toast.error(String(error));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <Trash2 className="text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </AppScreen>
  );
}
