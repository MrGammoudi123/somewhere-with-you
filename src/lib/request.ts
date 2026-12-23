/** The production transport is unchanged; review scenarios can inject an isolated request handler. */
export type GameRequest = (path: string, init?: RequestInit) => Promise<Response>;
export const liveRequest: GameRequest = (path, init) => fetch(path, init);
