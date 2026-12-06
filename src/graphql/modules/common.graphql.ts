import { Types } from "mongoose";
import { GraphQLContext, toGraphQLError } from "../context";

export type AnyRecord = Record<string, any>;

export type ResolverFn = (
    parent: any,
    args: any,
    context: GraphQLContext
) => any;

export type ResolverMap = Record<string, Record<string, ResolverFn>>;

export const commonTypeDefs = `#graphql
type ActionResult {
    success: Boolean!
    message: String!
}

type DeleteCountPayload {
    success: Boolean!
    deletedCount: Int!
}
`;

export function resolveId(source: AnyRecord): string {
    const raw = source?._id ?? source?.id;
    return raw ? String(raw) : "";
}

export function toIsoDate(value: unknown): string {
    if (value instanceof Date) return value.toISOString();
    if (typeof value === "string") return value;
    return new Date().toISOString();
}

export async function canViewerAccessUserContent(
    viewerId: Types.ObjectId,
    targetId: Types.ObjectId,
    ctx: GraphQLContext
): Promise<boolean> {
    if (viewerId.equals(targetId)) return true;

    if (await ctx.repositories.blacklistRepository.isBlockedBetween(viewerId, targetId)) {
        return false;
    }

    const target = await ctx.repositories.userRepository.getOne({ _id: targetId });
    if (!target) return false;
    if (!target.isPrivate) return true;

    const [areFriends, followRelation] = await Promise.all([
        ctx.repositories.friendRepository.areFriends(viewerId, targetId),
        ctx.repositories.followRepository.find(viewerId, targetId)
    ]);

    return Boolean(areFriends) || followRelation?.status === "accepted";
}

export async function runWithErrorMapping<T>(fn: () => Promise<T>): Promise<T> {
    try {
        return await fn();
    } catch (error) {
        throw toGraphQLError(error);
    }
}

export function mergeResolverMaps(...maps: ResolverMap[]): ResolverMap {
    const merged: ResolverMap = {};
    for (const map of maps) {
        for (const [typeName, fields] of Object.entries(map)) {
            merged[typeName] = {
                ...(merged[typeName] ?? {}),
                ...fields
            };
        }
    }
    return merged;
}
