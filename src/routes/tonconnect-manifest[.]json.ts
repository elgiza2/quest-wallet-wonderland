import { createFileRoute } from "@tanstack/react-router";
import welcomeAsset from "@/assets/nft/horse-welcome.jpg.asset.json";

/** TON Connect manifest; mirrors the requesting origin so wallets accept it on any deploy URL. */
export const Route = createFileRoute("/tonconnect-manifest.json")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin;
        return Response.json(
          {
            "ton-connect-manifest-version": "2.0.0",
            url: origin,
            name: "STONE",
            iconUrl: new URL(welcomeAsset.url, origin).href,
          },
          { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60" } },
        );
      },
    },
  },
});