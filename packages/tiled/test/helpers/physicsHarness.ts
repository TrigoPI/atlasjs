import { Bound, Vec2 } from "@atlasjs/math";
import { AssetPlugin } from "@atlasjs/assets";
import { Engine, Plugin } from "@atlasjs/core";
import { NEXUS, NexusPlugin } from "@atlasjs/nexus";
import { GameplayPlugin } from "@atlasjs/gameplay";
import { INERTIAL_ENGINE, InertialPlugin } from "@atlasjs/inertia";
import type { SceneContext, ServiceToken } from "@atlasjs/core";
import type { Collider, ColliderDesc, PhysicsWorld } from "@atlasjs/inertia";

const FIXED_DELTA: number = 0.1;

class ProvideStub extends Plugin {
  private readonly token: ServiceToken<unknown>;
  private readonly value: unknown;

  public constructor(token: ServiceToken<unknown>, value: unknown) {
    super("stub-renderer", { provides: [token] });
    this.token = token;
    this.value = value;
  }

  public install(engine: Engine): void {
    engine.services.provide(this.token, this.value);
    this.deferred.resolve();
  }

  public uninstall(): void {}
}

export interface SceneNode {
  readonly sortPrimary: number;
  readonly sortSecondary: number;
}

export interface PhysicsHarness {
  readonly ctx: SceneContext;
  readonly created: readonly ColliderDesc[];
  readonly nodes: readonly SceneNode[];
  tick(): void;
}

export async function createPhysicsHarness(): Promise<PhysicsHarness> {
  const created: ColliderDesc[] = [];
  const nodes: SceneNode[] = [];
  const physics: Partial<PhysicsWorld> = {
    step: (): void => {},
    drainCollisions: (): void => {},
    syncCollidersWithBodies: (): void => {},
    clear: (): void => {},
    getGravity: (): Vec2 => new Vec2(),
    createCollider: (descriptor: ColliderDesc): Collider => {
      created.push(descriptor);
      return {} as Collider;
    },
  };

  let onTick: (dt: number) => void = (): void => {};
  const engine: Engine = new Engine({
    fixedDelta: FIXED_DELTA,
    loop: (callback: (dt: number) => void): (() => void) => {
      onTick = callback;
      return (): void => {};
    },
  });

  const gameplay: GameplayPlugin = new GameplayPlugin();
  const rendererToken: ServiceToken<unknown> | undefined =
    gameplay.requires.find(
      (token: ServiceToken<unknown>): boolean =>
        token !== NEXUS && token !== INERTIAL_ENGINE,
    );

  if (rendererToken === undefined) {
    throw new Error("GameplayPlugin no longer requires a renderer.");
  }

  engine.use(new NexusPlugin());
  engine.use(
    new ProvideStub(rendererToken, {
      createSampler: (): object => ({}),
      getCameraViewport: (): Bound => new Bound(0, 0, 1000, 1000),
      scene: {
        addChild: (node: SceneNode): void => {
          nodes.push(node);
        },
      },
    }),
  );
  engine.use(new InertialPlugin(physics as PhysicsWorld));
  engine.use(new AssetPlugin());
  engine.use(gameplay);
  await engine.start();

  return {
    ctx: {
      services: engine.services,
      events: engine.events,
      scheduler: {
        name: "test",
        add: (): never => {
          throw new Error("The importer must not schedule steps.");
        },
        enable: (): void => {},
        disable: (): void => {},
        remove: (): void => {},
      },
    },
    created,
    nodes,
    tick: (): void => onTick(FIXED_DELTA * 1.5),
  };
}
