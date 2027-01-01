import { type ReactNode, type RefObject, useEffect, useRef } from "react";

import { Engine } from "@atlasjs/core";
import { Vec2 } from "@atlasjs/math";
import { AssetPlugin } from "@atlasjs/assets";
import { AudioPlugin } from "@atlasjs/audio";
import { InputPlugin } from "@atlasjs/input";
import { NexusPlugin } from "@atlasjs/nexus";
import { InertialPlugin } from "@atlasjs/inertia";
import { RapierPhysicsWorld } from "@atlasjs/rapier";
import { GameplayPlugin } from "@atlasjs/gameplay";
import { GizmoPlugin } from "@atlasjs/gizmos";
import { NebulaPlugin } from "@atlasjs/nebula";
import { WebGPURenderer } from "@atlasjs/nebula-webgpu";

import { SandboxScene } from "../game/SandboxScene";
import { throttle } from "./throttle";

export function GameCanvas({
  onFps,
  onError,
}: {
  onFps: (fps: number) => void;
  onError: (error: unknown) => void;
}): ReactNode {
  const mountRef: RefObject<HTMLCanvasElement | null> =
    useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const engine: Engine = new Engine();
    const mount: HTMLCanvasElement | null = mountRef.current;

    if (!mount) {
      throw new Error("Mount element not found");
    }

    const showColliders: boolean = new URLSearchParams(
      window.location.search,
    ).has("colliders");

    const physicsWorld: RapierPhysicsWorld = new RapierPhysicsWorld({
      unitsPerMeter: 100,
      gravity: new Vec2(0, 0),
    });

    engine
      .use(new AssetPlugin())
      .use(new AudioPlugin())
      .use(new InputPlugin({ target: mount }))
      .use(new InertialPlugin(physicsWorld))
      .use(new NebulaPlugin(new WebGPURenderer(mount)))
      .use(new NexusPlugin())
      .use(new GameplayPlugin())
      .use(new GizmoPlugin({ showColliders }));

    const reportFps: (fps: number) => void = throttle((fps: number): void => {
      onFps(Math.round(fps));
    }, 500);

    engine
      .start()
      .then((): Promise<void> => engine.scene.set(new SandboxScene(reportFps)))
      .catch((error: unknown): void => {
        console.error("Failed to start the sandbox", error);
        onError(error);
      });

    return () => engine.stop();
  }, [onFps, onError]);

  return <canvas ref={mountRef} style={{ width: "100vw", height: "100vh" }} />;
}
