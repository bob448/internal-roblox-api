import { type TestContext } from "node:test";
import {
    getAllPlaceServers,
    getAllUniversePlaces,
    getPlaceServers,
    getThumbnailBatch,
    getUniversePlaces,
    getUserInfo,
    placeToUniverse,
} from "../../dist/js/wrappers.js";
import type { ThumbnailBatchRequest } from "../../dist/js/schema.js";

export function registerTests(context: TestContext) {
    context.test("wrappers", (context) => {
        const testUser = "Roblox";
        const testPlace = 1818;
        const testUniverse = 13058;
        const testThumbnailBatch: ThumbnailBatchRequest = [
            {
                size: "768x432",
                targetId: 1818,
                type: "GameThumbnail",
                format: "webp",
            },
        ];

        context.test("user info", (context) => {
            context.assert.doesNotThrow(() =>
                getUserInfo({
                    excludeBannedUsers: false,
                    usernames: [testUser],
                }),
            );
        });
        context.test("place servers", (context) => {
            context.assert.doesNotReject(() => getPlaceServers(testPlace, 0));
            context.assert.doesNotReject(async () => {
                for await (const _ of getAllPlaceServers(testPlace, 0)) {
                }
            });
        });
        context.test("universe places", (context) => {
            context.assert.doesNotReject(() => getUniversePlaces(testUniverse));
            context.assert.doesNotReject(() =>
                getAllUniversePlaces(testUniverse),
            );
        });
        context.test("thumbnail batch", (context) => {
            context.assert.doesNotReject(() =>
                getThumbnailBatch(testThumbnailBatch),
            );
        });
        context.test("place to universe", (context) => {
            context.assert.doesNotReject(() => placeToUniverse(testPlace));
        });
    });
}
