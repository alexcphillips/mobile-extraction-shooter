/**
 * Whether raids go to the raid server (?raidserver): a test of it (docs/coop.md C14) until
 * every raid does (C17). On its own, so the menu needn't load the raid's code to ask.
 */
export const onRaidServer = (): boolean => new URLSearchParams(location.search).has('raidserver');
