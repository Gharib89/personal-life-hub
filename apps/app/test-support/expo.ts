// The `expo` package cannot load on Node: a stand-in for the one export the app reads, which a test may mock.
export async function reloadAppAsync(_reason?: string): Promise<void> {}
