/**
 * Is this arrival on Work a way back from a project?
 *
 * The big list entrance is for arriving. Someone who has already been on Work in this visit and steps
 * back out of a project to pick another one gets the light entrance (the one list ↔ grid uses) instead.
 * In memory only, so a reload counts as a new visit.
 */
const WORK_PATH = "/projects";

let pathOnScreen: string | null = null;
let workSeen = false;

/** Called once a path has committed (RouteTransition). */
export function recordPathOnScreen(pathname: string) {
  pathOnScreen = pathname;
  workSeen ||= pathname === WORK_PATH;
}

/** Read while Work first renders: the path on screen is then still the page being left. */
export function isReturningToWork(): boolean {
  return workSeen && pathOnScreen !== null && pathOnScreen.startsWith(`${WORK_PATH}/`);
}
