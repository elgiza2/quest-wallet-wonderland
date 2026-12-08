<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Imported application
- Keep the target TanStack bootstrap, pinned framework versions, and generated Supabase integration files when importing source; this preserves runtime compatibility and the connected backend.
- Retain signed Telegram Mini App authentication for player actions and server-verified roles for admin operations; never trust browser-supplied identities or balances.
- Use the connected external Supabase project in this import; this project cannot enable Lovable Cloud while that connection exists.
- Keep bot message and TON manifest origins aligned with the approved published site; switch live Telegram settings only after verifying that destination to avoid interrupting the bot.
- Send Telegram menu settings as form data with a JSON-serialized menu_button, then read them back; nested JSON requests may report success without persisting the URL.

- Reconcile manual requests through the shared bounded server routine from player history, authorized admin refresh and the authenticated external-job endpoint; this keeps payment proofs and notification retries consistent without performing fulfillment.
- Retry a welcome photo with its approved public asset URL when worker self-fetch fails; this preserves photo delivery without exposing arbitrary image hosts.

- Use the shared TON confirmation helper for manual and game-shop payments, falling back to finalized TON Center transfers when TON API fails; share provider reads within each batch without sharing payment authorization.
- Player screens confirm their own TON payment with one tolerant direct check and poll only live payments; full pending scans stay with the admin refresh and scheduled job, and limited provider reads are retried, because keyless TON providers rate-limit shared worker addresses. Optional `TONCENTER_API_KEY` / `TONAPI_KEY` secrets are sent when present.
