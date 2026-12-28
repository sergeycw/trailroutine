import { createContext, useContext } from 'react';
import type { RoutePage } from './controller';

// The page of a route for the components: App creates the controller one time with its network and clipboard
export const RoutePageContext = createContext<RoutePage | null>(null);

export function useRoutePage(): RoutePage {
    const page = useContext(RoutePageContext);
    if (!page) {
        throw new Error('useRoutePage outside RoutePageContext');
    }
    return page;
}
