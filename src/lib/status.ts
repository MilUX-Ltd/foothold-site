// A page's status as the pack gives it. A plain module with no imports, so both the
// build-time code and the map's bundled script can use it.

/** The status the pack gives a page that no longer runs, such as a cluster that has closed. */
export const CEASED_STATUS = 'ceased';

/** Whether the pack marks a page as ceased. It still has its page; it is left out of counts. */
export function isCeased(node: { status?: string }): boolean {
  return node.status?.trim().toLowerCase() === CEASED_STATUS;
}
