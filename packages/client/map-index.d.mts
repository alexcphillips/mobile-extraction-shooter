import type { Plugin } from 'vite';

export function mapIndexData(): Promise<{
  hotspots: [string, unknown[]][];
  rates: [string, [string, number][]][];
}>;
export function mapIndex(): Plugin;
