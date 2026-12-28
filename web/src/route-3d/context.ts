import { createContext, useContext } from 'react';
import type { LatLng } from '@/tracks/model';

export interface Frame {
    color: string;
    // CSS px
    width: number;
    height: number;
    pixelRatio: number;
}

export interface RouteViewPicture {
    canvas: HTMLCanvasElement;
    // HTML with links, as in the attribution of the map
    attribution: string;
}

export type DrawView = (frame: Frame) => Promise<RouteViewPicture>;

// In two steps: first the relief says if a 3D view adds anything to the route (null: it does not), and only then the
// page makes a place for the picture
export type PlanRouteView = (segments: readonly (readonly LatLng[])[], signal: AbortSignal) => Promise<DrawView | null>;

const planRouteView: PlanRouteView = async (segments, signal) =>
    (await import('./plan')).createPlanRouteView()(segments, signal);

// Browser tests of the app give their own plan: the real one is a second map, which loads its tiles past the props of App
export const PlanRouteViewContext = createContext<PlanRouteView>(planRouteView);

export const usePlanRouteView = () => useContext(PlanRouteViewContext);
