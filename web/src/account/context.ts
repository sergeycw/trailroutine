import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import type { Account, AccountState } from './controller';

export const AccountContext = createContext<Account | null>(null);

export function useAccount(): Account {
    const account = useContext(AccountContext);
    if (!account) {
        throw new Error('AccountContext is missing');
    }
    return account;
}

export function useAccountState<T>(selector: (state: AccountState) => T): T {
    return useStore(useAccount().store, selector);
}
