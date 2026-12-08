import { COMMUNITY_CHAT, COMMUNITY_URL } from "./bot";

export interface GramTask {
  id: string;
  title: string;
  handle: string;
  url: string;
  kind: "channel" | "group" | "app";
}

export const TASKS: GramTask[] = [
  {
    id: "neon-horse-community",
    title: "Join NEON HORSE community",
    handle: COMMUNITY_CHAT,
    url: COMMUNITY_URL,
    kind: "channel",
  },
  {
    id: "open-gata67osbot",
    title: "Open gata67osbot",
    handle: "@gata67osbot",
    url: "https://t.me/gata67osbot",
    kind: "app",
  },
];