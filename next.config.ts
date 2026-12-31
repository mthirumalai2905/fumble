import type { NextConfig } from 'next';
const c: NextConfig = { poweredByHeader: false, devIndicators: false, turbopack: { root: import.meta.dirname } };
export default c;
