export function getGamePage(placeId: number | string): string {
    return `https://www.roblox.com/games/${placeId}`;
}
export function getLaunchURI(placeId: number | string): string {
    return `roblox://experiences/start?placeId=${placeId}`;
}
export function getServerLaunchURI(
    placeId: number | string,
    serverId: string,
): string {
    return `roblox://experiences/start?placeId=${placeId}&gameInstanceId=${serverId}`;
}
/**
 * Gets the place id from a roblox place url
 */
export function getPlaceId(url: string | URL): number | undefined {
    url = new URL(url);

    const pathParts = url.pathname.split("/");

    // get the last part of the path
    // if the last part is undefined (trailing slash),
    // get the second last part instead.
    let placeIdStr = pathParts.pop() || pathParts.pop();

    if (placeIdStr) {
        let parsed = Number.parseInt(placeIdStr);

        if (isNaN(parsed)) {
            // roblox games urls have the game name
            // at the end after the placeid, so try one more time.
            placeIdStr = pathParts.pop();
            parsed = Number.parseInt(placeIdStr ?? "");
        }

        return isNaN(parsed) ? undefined : parsed;
    }

    return undefined;
}
