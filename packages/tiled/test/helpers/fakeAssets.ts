import type { AssetLoader, LoadContext } from "@atlasjs/assets";
import {
  type Sprite,
  type SpriteAsset,
  type TileSetAsset,
  SpriteLoader,
  TileSet,
} from "@atlasjs/gameplay";

type Texture = Sprite["texture"];
type TextureAsset = SpriteAsset["texture"];

export function fakeTexture(id: string): Texture {
  return {
    id,
    __kind: "texture2D",
    width: 1,
    height: 1,
    destroy: (): void => {},
  };
}

export class FakeTextureLoader implements AssetLoader<TextureAsset, Texture> {
  public readonly type: string = "texture";

  public async load(asset: TextureAsset): Promise<Texture> {
    return fakeTexture(asset.source);
  }
}

export class RecordingSpriteLoader extends SpriteLoader {
  public readonly loaded: SpriteAsset[] = [];

  public override load(asset: SpriteAsset, ctx: LoadContext): Promise<Sprite> {
    this.loaded.push(asset);
    return super.load(asset, ctx);
  }
}

export class FakeTileSetLoader implements AssetLoader<TileSetAsset, TileSet> {
  public readonly type: string = "tileset";
  public readonly loaded: TileSetAsset[] = [];

  public async load(asset: TileSetAsset): Promise<TileSet> {
    this.loaded.push(asset);

    return new TileSet(fakeTexture(asset.texture.source), asset);
  }
}
