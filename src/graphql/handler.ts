import { createHandler } from "graphql-http/lib/use/express";
import { graphqlSchema } from "./schema";
import { createGraphQLContext, GraphQLContext } from "./context";

export const graphqlHandler = createHandler<GraphQLContext>({
    schema: graphqlSchema,
    context: (req) => createGraphQLContext(req.raw, req.context.res)
});
