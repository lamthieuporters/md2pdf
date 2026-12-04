declare module "@plantuml/core/plantuml-wasm.js" {
  export type RenderOptions = {
    dark?: boolean;
    maxSvgSize?: number;
  };

  export function isWasmGCSupported(): boolean;
  export function ready(options?: {
    integrity?: string;
    wasm?:
      | string
      | URL
      | ArrayBuffer
      | ArrayBufferView
      | Blob
      | Response
      | Promise<unknown>;
  }): Promise<void>;
  export function render(
    lines: string[],
    targetId: string,
    options?: RenderOptions,
  ): Promise<void>;
  export function renderToString(
    lines: string[],
    onSuccess: (svg: string) => void,
    onError: (message: string) => void,
    options?: RenderOptions,
  ): void;
}

declare module "@plantuml/core/plantuml.js" {
  export function renderToString(
    lines: string[],
    onSuccess: (svg: string) => void,
    onError: (message: string) => void,
    options?: {
      dark?: boolean;
      maxSvgSize?: number;
    },
  ): void;
}

declare module "@plantuml/core/viz-global.js";
