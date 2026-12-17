export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
export const BUILD_ID = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';
const YEAR = typeof __BUILD_YEAR__ === 'number' ? __BUILD_YEAR__ : new Date().getFullYear();
export const VERSION_LINE = `Version ${APP_VERSION} (build ${BUILD_ID})`;
export const COPYRIGHT_LINE = `\u00a9 ${YEAR} Sajan Rajaratne, trading as Diniyo Apps. All rights reserved.`;
