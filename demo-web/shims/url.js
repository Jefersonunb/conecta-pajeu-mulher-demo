export const fileURLToPath = () => '/app/server.js';
export const pathToFileURL = p => new URL('file://' + p);
export default { fileURLToPath, pathToFileURL };
