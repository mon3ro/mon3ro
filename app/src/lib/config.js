import { address } from 'monerolib';

export const NETWORK = import.meta.env.VITE_NETWORK;
/**
 * The addresses of the service fee. The first one gets new fees, the others got them before. Without
 * them the wallet takes no service fee.
 */
export const SERVICE_FEE_ADDRESSES = import.meta.env.VITE_FEE_ADDRESSES
  ? import.meta.env.VITE_FEE_ADDRESSES.split(',')
  : [];
export const SERVICE_FEE_RECIPIENT = SERVICE_FEE_ADDRESSES.length
  ? address(NETWORK).decode(SERVICE_FEE_ADDRESSES[0])
  : null;
