import type { ShareRatio, ShareTheme } from '$lib/ask/share-card';

/** Options every card has, plus its own on/off toggles (showDate, showStatus…). */
export type CardOptions = { template: string; ratio: ShareRatio; theme: ShareTheme } & { [toggle: string]: string | boolean };

export type DrawCard = (canvas: HTMLCanvasElement, options: CardOptions, scale?: number) => void;
