import type { VideoGameId } from "./video-games";
import runner from "@/assets/arcade/citrus-covers/runner-game.webp.asset.json";
import flappy from "@/assets/arcade/citrus-covers/flappy-game.webp.asset.json";
import snake from "@/assets/arcade/citrus-covers/snake-game.webp.asset.json";
import breakout from "@/assets/arcade/citrus-covers/breakout-game.webp.asset.json";
import stack from "@/assets/arcade/citrus-covers/stack-game.webp.asset.json";
import shooter from "@/assets/arcade/citrus-covers/shooter-game.webp.asset.json";
import rain from "@/assets/arcade/citrus-covers/rain-game.webp.asset.json";
import catchCover from "@/assets/arcade/citrus-covers/catch-game.webp.asset.json";
import whack from "@/assets/arcade/citrus-covers/whack-game.webp.asset.json";
import tiles from "@/assets/arcade/citrus-covers/tiles-game.webp.asset.json";
import jumper from "@/assets/arcade/citrus-covers/jumper-game.webp.asset.json";
import pong from "@/assets/arcade/citrus-covers/pong-game.webp.asset.json";
import asteroid from "@/assets/arcade/citrus-covers/asteroid-game.webp.asset.json";
import timing from "@/assets/arcade/citrus-covers/timing-game.webp.asset.json";
import lanes from "@/assets/arcade/citrus-covers/lanes-game.webp.asset.json";
import plane from "@/assets/arcade/citrus-covers/sky-boom-game.webp.asset.json";
import apple from "@/assets/arcade/citrus-covers/apple-game.webp.asset.json";
import plinko from "@/assets/arcade/citrus-covers/plinko-game.webp.asset.json";

export const videoCovers: Record<VideoGameId, { url: string }> = {
  runner, flappy, snake, breakout, stack, shooter, rain, catch: catchCover,
  whack, tiles, jumper, pong, asteroid, timing, lanes, plane, apple, plinko,
};
