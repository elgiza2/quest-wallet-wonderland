import { useCallback, useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { initialMiningState, type GameId } from "@/lib/mining";
import { readMining, miningAction, beginGame } from "@/lib/lumi-economy.functions";
import type { GameProof } from "@/lib/game-replay";
import { getWebApp } from "@/lib/telegram";
export const useMining = () => {
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(0);
  const [initData, setInitData] = useState("");
  const client = useQueryClient();
  const read = useServerFn(readMining),
    act = useServerFn(miningAction),
    begin = useServerFn(beginGame);
  useEffect(() => {
    setReady(true);
    const tick = () => {
      setNow(Date.now());
      setInitData(getWebApp()?.initData ?? "");
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  const query = useQuery({
    queryKey: ["lumi-mining"],
    queryFn: () => read({ data: { initData } }),
    enabled: Boolean(initData),
    staleTime: 15000,
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: (data: Omit<Parameters<typeof miningAction>[0]["data"], "initData">) =>
      act({ data: { ...data, initData } }),
    onSuccess: (state) => client.setQueryData(["lumi-mining"], state),
    onError: (error) => toast.error(error.message),
  });
  const run = useCallback(
    (data: Omit<Parameters<typeof miningAction>[0]["data"], "initData">) => {
      if (!initData) {
        toast.error("Open Utya from Telegram to save your rewards.");
        return;
      }
      mutation.mutate(data);
    },
    [initData, mutation.mutate],
  );
  return {
    state: query.data ?? initialMiningState(0),
    now,
    ready,
    start: () => run({ action: "start" }),
    claim: () => run({ action: "claim" }),
    claimWelcomeGift: (_coins: number) => {},
    dismissWelcomeIntro: () => run({ action: "welcomeSeen" }),
    completeTaskReward: (taskId: string, _coins: number) => run({ action: "task", taskId }),
    convert: (amount: number, _coin: number | null, _gram: number | null) =>
      run({ action: "convert", amount }),
    markFeePaid: (reference?: string) => {
      if (reference) run({ action: "fee", reference });
      else toast.info("Payment is pending on-chain verification.");
    },
    watchAd: () => run({ action: "ad" }),
    recordPurchase: (serverId: string, reference: string) => {
      run({ action: "purchase", serverId, reference });
      toast.info("NFT payment submitted for verification.");
    },
    startGame: async (game: GameId) => {
      const launch = getWebApp()?.initData ?? "";
      if (!launch) return { id: "", seed: Math.floor(Math.random() * 4294967296) };
      const session = await begin({ data: { initData: launch, game } });
      await client.invalidateQueries({ queryKey: ["lumi-mining"] });
      return session;
    },
    rewardGame: (game: GameId, score: number, proof: GameProof) => {
      if (proof.runId) run({ action: "game", game, score, proof });
    },
  };
};
