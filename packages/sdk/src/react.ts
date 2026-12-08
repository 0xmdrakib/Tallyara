'use client';
import { useEffect } from 'react';
import type { TallyaraTracker } from './index';
/** Pass the result of wagmi's useAccount(). Reconnect states do not reset identity. */
export function useTallyaraWallet(tracker: TallyaraTracker, account: { address?: string; chainId?: number; connector?: { name: string }; status: string }) {
  const { address, chainId, connector, status } = account;
  useEffect(() => {
    if (status === 'connected' && address) tracker.identifyWallet(address, connector?.name, chainId);
    if (status === 'disconnected') tracker.disconnectWallet();
  }, [tracker, address, chainId, connector?.name, status]);
}

/** @deprecated Use useTallyaraWallet. */
export const useOrbitWallet = useTallyaraWallet;
