import { GraphQLError } from "graphql";
import { setCookies } from "../../app/auth/utils";
import {
    extractCookieValue,
    GraphQLContext,
    requireAuth
} from "../context";
import { ResolverMap, runWithErrorMapping } from "./common.graphql";

export const authTypeDefs = `#graphql
type AuthPayload {
    message: String!
    requiresTwoStepVerification: Boolean!
    accessToken: String
    refreshToken: String
}

type VerifyAccountPayload {
    message: String!
    email: String!
    isVerified: Boolean!
}

type TwoStepStatusPayload {
    message: String!
    isTwoStepVerificationEnabled: Boolean!
}

input RegisterInput {
    name: String!
    email: String!
    password: String!
    phoneNumber: String
    gender: Int
}

input VerifyAccountInput {
    email: String!
    code: String!
}

input LoginInput {
    email: String!
    password: String!
    fcmToken: String
}

input ResetPasswordInput {
    email: String!
    code: String!
    newPassword: String!
}
`;

export const authMutationFields = `#graphql
    register(input: RegisterInput!): User!
    verifyAccount(input: VerifyAccountInput!): VerifyAccountPayload!
    login(input: LoginInput!): AuthPayload!
    loginWithGoogle(idToken: String!): AuthPayload!
    sendOtp(email: String!): ActionResult!
    requestPasswordReset(email: String!): ActionResult!
    resetPassword(input: ResetPasswordInput!): ActionResult!
    verifyTwoStepLogin(email: String!, code: String!): AuthPayload!
    enableTwoStepVerification: ActionResult!
    verifyTwoStepActivation(code: String!): TwoStepStatusPayload!
    refreshToken(token: String): AuthPayload!
    logout(refreshToken: String): ActionResult!
`;

function buildTokenAuthPayload(
    context: GraphQLContext,
    result:
        | { requiresTwoStepVerification: boolean }
        | { accessToken: string; refreshToken: string },
    successMessage = "Login successful"
) {
    if ("requiresTwoStepVerification" in result && result.requiresTwoStepVerification) {
        return {
            message: "Verification code sent",
            requiresTwoStepVerification: true,
            accessToken: null,
            refreshToken: null
        };
    }

    const tokens = result as { accessToken: string; refreshToken: string };
    if (context.res) {
        setCookies(context.res, tokens.accessToken, tokens.refreshToken);
    }

    return {
        message: successMessage,
        requiresTwoStepVerification: false,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken
    };
}

export const authResolvers: ResolverMap = {
    Mutation: {
        register: (_parent, args: { input: any }, context) =>
            runWithErrorMapping(async () => {
                const user = await context.services.authService.register(args.input ?? {});
                const obj = user.toObject();
                delete obj.password;
                return obj;
            }),

        verifyAccount: (_parent, args: { input: any }, context) =>
            runWithErrorMapping(async () => {
                const user = await context.services.authService.verifyAccount(args.input ?? {});
                return {
                    message: "Account verified successfully",
                    email: user.email,
                    isVerified: user.isVerified === true
                };
            }),

        login: (_parent, args: { input: any }, context) =>
            runWithErrorMapping(async () => {
                const result = await context.services.authService.login(args.input ?? {});
                return buildTokenAuthPayload(context, result, "Login successful");
            }),

        loginWithGoogle: (_parent, args: { idToken: string }, context) =>
            runWithErrorMapping(async () => {
                const result = await context.services.authService.loginWithGoogle(args.idToken);
                return buildTokenAuthPayload(context, result, "Login successful");
            }),

        sendOtp: (_parent, args: { email: string }, context) =>
            runWithErrorMapping(async () => {
                await context.services.authService.sendOtp({ email: args.email });
                return { success: true, message: "OTP sent successfully" };
            }),

        requestPasswordReset: (_parent, args: { email: string }, context) =>
            runWithErrorMapping(async () => {
                await context.services.authService.requestPasswordReset(args.email);
                return {
                    success: true,
                    message: "If the account exists, a password reset code has been sent"
                };
            }),

        resetPassword: (_parent, args: { input: any }, context) =>
            runWithErrorMapping(async () => {
                await context.services.authService.resetPassword(args.input ?? {});
                return { success: true, message: "Password reset successfully" };
            }),

        verifyTwoStepLogin: (_parent, args: { email: string; code: string }, context) =>
            runWithErrorMapping(async () => {
                const tokens = await context.services.authService.verifyTwoStepLogin(
                    args.email,
                    args.code
                );
                return buildTokenAuthPayload(context, tokens, "Login successful");
            }),

        enableTwoStepVerification: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                await context.services.authService.enable2StepVerification(authUser.id);
                return {
                    success: true,
                    message: "Two-step verification code sent"
                };
            }),

        verifyTwoStepActivation: (_parent, args: { code: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const user = await context.services.authService.verifyCodeActiveTwoStepVerification(
                    authUser.id,
                    args.code
                );
                return {
                    message: "Two-step verification enabled",
                    isTwoStepVerificationEnabled: user.isTwoStepVerificationEnabled === true
                };
            }),

        refreshToken: (_parent, args: { token?: string | null }, context) =>
            runWithErrorMapping(async () => {
                const cookieRefresh =
                    (typeof context.req?.cookies?.refresh_token === "string"
                        ? context.req.cookies.refresh_token
                        : undefined) ??
                    extractCookieValue(
                        typeof context.req?.headers?.cookie === "string"
                            ? context.req.headers.cookie
                            : undefined,
                        "refresh_token"
                    );

                const token = args.token ?? cookieRefresh;
                if (typeof token !== "string" || !token.trim()) {
                    throw new GraphQLError("No refresh token provided", {
                        extensions: { code: "UNAUTHENTICATED", statusCode: 401 }
                    });
                }

                const tokens = await context.services.authService.refreshToken(token.trim());
                return buildTokenAuthPayload(context, tokens, "Tokens refreshed successfully");
            }),

        logout: (_parent, args: { refreshToken?: string | null }, context) =>
            runWithErrorMapping(async () => {
                requireAuth(context);
                const accessToken = context.rawAccessToken;
                if (!accessToken) {
                    throw new GraphQLError("No access token provided", {
                        extensions: { code: "UNAUTHENTICATED", statusCode: 401 }
                    });
                }

                const cookieRefresh =
                    typeof context.req?.cookies?.refresh_token === "string"
                        ? context.req.cookies.refresh_token
                        : undefined;
                const refreshToken = args.refreshToken ?? cookieRefresh;

                await context.services.authService.revokeSessions(
                    accessToken,
                    typeof refreshToken === "string" ? refreshToken : undefined
                );

                if (context.res) {
                    context.res.clearCookie("access_token");
                    context.res.clearCookie("refresh_token", { path: "/api/auth" });
                }

                return { success: true, message: "Logged out successfully" };
            })
    }
};
