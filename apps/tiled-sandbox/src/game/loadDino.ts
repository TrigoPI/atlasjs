import { Vec2 } from "@atlasjs/math";
import type { AssetManager } from "@atlasjs/assets";
import { type Texture2D, TextureAsset } from "@atlasjs/nebula";

import {
  type Frame,
  Sprite,
  SpriteAnimation,
  SpriteSheet,
} from "@atlasjs/gameplay";

import dinoUrl from "@assets/sprites/dino_green.png";

const FRAME_HEIGHT: number = 24;
const FEET_Y: number = 21;

export interface DinoAssets {
  readonly sprite: Sprite;
  readonly clips: Record<"idle" | "run", SpriteAnimation>;
}

export async function loadDino(assets: AssetManager): Promise<DinoAssets> {
  const texture: Texture2D = await assets.load<Texture2D>(
    new TextureAsset(dinoUrl),
  );

  const sheet: SpriteSheet = SpriteSheet.fromAutoGrid({
    texture,
    name: "dino",
    rows: 1,
    columns: 24,
    pivot: new Vec2(0.5, FEET_Y / FRAME_HEIGHT),
  });

  const first: Frame = sheet.get("dino_0");

  return {
    sprite: new Sprite(texture, { rect: first.rect, pivot: first.pivot }),
    clips: {
      idle: loop(sheet, 0, 3, 5),
      run: loop(sheet, 4, 9, 12),
    },
  };
}

function loop(
  sheet: SpriteSheet,
  first: number,
  last: number,
  fps: number,
): SpriteAnimation {
  return new SpriteAnimation({
    frames: sheet.getManyInRange("dino_", first, last),
    fps,
    loop: true,
    autoPlay: true,
  });
}
