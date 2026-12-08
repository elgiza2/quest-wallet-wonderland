import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { GramTask } from "@/lib/tasks";
import { COMMUNITY_CHAT } from "@/lib/bot";
export const useTasks = () => {
  const query = useQuery({
    queryKey: ["lumi-tasks", COMMUNITY_CHAT, 2],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lumi_tasks")
        .select("id,title,handle,url,kind")
        .order("created_at")
        .limit(200);
      if (error) throw new Error("Could not load tasks.");
      return (data ?? []) as GramTask[];
    },
    staleTime: 10000,
    refetchOnWindowFocus: true,
  });
  return { tasks: query.data ?? [], error: query.error, isLoading: query.isLoading };
};
