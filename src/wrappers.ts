import { setQueryParamIfDefined } from "./utils/queryParams.js";
import { ensureOk } from "./utils/response.js";
import { sleep } from "./utils/sleep.js";
import { endpoints } from "./endpoints.js";
import type {
    PlaceServers,
    PlaceServersItem,
    PlaceToUniverse,
    ThumbnailBatchRequest,
    ThumbnailBatchResponse,
    UniversePlaces,
    UserInfoRequest,
    UserInfoResponse,
} from "./schema.js";

export async function requestPlaceToUniverse(
    placeId: number | string,
): Promise<Response> {
    return await fetch(
        endpoints.placeToUniverse.replace("{placeId}", placeId.toString()),
    );
}

/**
 * Converts a place id to a universe id by using the `placeToUniverseEndpoint` url.
 *
 * @throws `Error` if the response is not ok.
 * @param placeId the placeId to convert
 */
export async function placeToUniverse(
    placeId: number | string,
): Promise<number | undefined> {
    const response = await requestPlaceToUniverse(placeId);

    ensureOk(response);

    const json = (await response.json()) as PlaceToUniverse;

    return json.universeId;
}

export async function requestThumbnailBatch(
    request: ThumbnailBatchRequest,
): Promise<Response> {
    return await fetch(endpoints.thumbnailBatch, {
        body: JSON.stringify(request),
        method: "POST",
    });
}

export async function getThumbnailBatch(
    request: ThumbnailBatchRequest,
): Promise<ThumbnailBatchResponse> {
    const response = await requestThumbnailBatch(request);

    ensureOk(response);

    return (await response.json()) as ThumbnailBatchResponse;
}

export async function requestUniversePlaces(
    universeId: number | string,
    isUniverseCreation?: boolean,
    limit?: number,
    cursor?: string,
    sortOrder?: string,
): Promise<Response> {
    const queryParams = new URLSearchParams();

    setQueryParamIfDefined(
        queryParams,
        "isUniverseCreation",
        isUniverseCreation,
    );
    setQueryParamIfDefined(queryParams, "limit", limit);
    setQueryParamIfDefined(queryParams, "cursor", cursor);
    setQueryParamIfDefined(queryParams, "sortOrder", sortOrder);

    let requestUrl = endpoints.universePlaces.replace(
        "{universeId}",
        universeId.toString(),
    );

    if (queryParams.size > 0) requestUrl += `?${queryParams}`;

    return await fetch(requestUrl);
}

export async function getUniversePlaces(
    universeId: number | string,
    isUniverseCreation?: boolean,
    limit?: number,
    cursor?: string,
    sortOrder?: string,
): Promise<UniversePlaces> {
    const response = await requestUniversePlaces(
        universeId,
        isUniverseCreation,
        limit,
        cursor,
        sortOrder,
    );

    ensureOk(response);

    return (await response.json()) as UniversePlaces;
}

export async function getAllUniversePlaces(
    universeId: number | string,
    isUniverseCreation?: boolean,
    limit?: number,
    sortOrder?: string,
): Promise<UniversePlaces> {
    const places: UniversePlaces[] = [];

    let lastResponse: UniversePlaces = await getUniversePlaces(
        universeId,
        isUniverseCreation,
        limit,
        undefined,
        sortOrder,
    );

    places.push(lastResponse);

    while (lastResponse.nextPageCursor) {
        lastResponse = await getUniversePlaces(
            universeId,
            isUniverseCreation,
            limit,
            lastResponse.nextPageCursor,
            sortOrder,
        );
        places.push(lastResponse);
    }

    return {
        data: places
            .map((places) => {
                return places.data;
            })
            .flat(),
    };
}

export async function requestPlaceServers(
    placeId: number | string,
    serverType: number | string,
    includeAuth?: boolean,
    auth?: string,
    orderBy?: string | number,
    limit?: string | number,
    cursor?: string,
    excludeFullGames?: boolean,
): Promise<Response> {
    const queryParams = new URLSearchParams();

    setQueryParamIfDefined(queryParams, "orderBy", orderBy);
    setQueryParamIfDefined(queryParams, "limit", limit);
    setQueryParamIfDefined(queryParams, "cursor", cursor);
    setQueryParamIfDefined(queryParams, "excludeFullGames", excludeFullGames);

    let requestUrl = endpoints.placeServers
        .replace("{placeId}", placeId.toString())
        .replace("{serverType}", serverType.toString());

    if (queryParams.size > 0) requestUrl += `?${queryParams}`;

    return await fetch(requestUrl, {
        credentials: (includeAuth && !auth && "include") || undefined,
        headers: (includeAuth && auth && [["Cookie", auth]]) || undefined,
    });
}

export async function getPlaceServers(
    placeId: number | string,
    serverType: number | string,
    includeAuth?: boolean,
    auth?: string,
    orderBy?: string | number,
    limit?: string | number,
    cursor?: string,
    excludeFullGames?: boolean,
): Promise<PlaceServers> {
    const response = await requestPlaceServers(
        placeId,
        serverType,
        includeAuth,
        auth,
        orderBy,
        limit,
        cursor,
        excludeFullGames,
    );

    ensureOk(response);

    return (await response.json()) as PlaceServers;
}

export const defaultPlaceServersDelay: PlaceServersDelay = {
    delayMs: 300,
    rateLimitDelay: 45 * 1000,
};

/**
 * delayMs: how long to wait in between getting each page.
 * rateLimitDelay: how long to wait before trying to get a page again after getting rate limited.
 */
export interface PlaceServersDelay {
    delayMs: number;
    rateLimitDelay: number;
}

/**
 * This endpoint has a rate limit, so this function may take some time to complete.
 *
 * @argument rateLimitMax how many times it can retry after getting ratelimited
 */
export async function* getAllPlaceServers<Id extends number | string>(
    placeId: Id,
    serverType: number | string,
    includeAuth?: boolean,
    auth?: string,
    orderBy?: string | number,
    limit?: string | number,
    excludeFullGames?: boolean,
    delayOptions: PlaceServersDelay = defaultPlaceServersDelay,
    rateLimitMax: number = 3,
): AsyncGenerator<PlaceServersItem[]> {
    let response = await requestPlaceServers(
        placeId,
        serverType,
        includeAuth,
        auth,
        orderBy,
        limit,
        undefined,
        excludeFullGames,
    );
    let placeServers: PlaceServers = (await response.json()) as PlaceServers;
    let cursor: string | undefined = placeServers.nextPageCursor;

    if (response.ok && placeServers.data) yield placeServers.data;

    let rateLimitedCount = 0;

    // status code 429 means rate limited for this endpoint.
    // when rate limited, a minute has to go by before another request is made.
    while (cursor || response.status == 429) {
        if (response.status == 429) {
            if (rateLimitedCount > rateLimitMax) return;

            if (rateLimitedCount) await sleep(delayOptions.rateLimitDelay);
            rateLimitedCount++;
        }

        response = await requestPlaceServers(
            placeId,
            serverType,
            includeAuth,
            auth,
            orderBy,
            limit,
            cursor,
            excludeFullGames,
        );

        if (!response.ok) {
            continue;
        }

        placeServers = (await response.json()) as PlaceServers;
        cursor = placeServers.nextPageCursor;

        yield placeServers.data!;

        await sleep(delayOptions.delayMs);
    }
}

export async function requestUserInfo(
    request: UserInfoRequest,
): Promise<Response> {
    return await fetch(endpoints.userInfo, {
        method: "POST",
        body: JSON.stringify(request),
    });
}
export async function getUserInfo(
    request: UserInfoRequest,
): Promise<UserInfoResponse> {
    const response = await requestUserInfo(request);

    ensureOk(response);

    return (await response.json()) as UserInfoResponse;
}
