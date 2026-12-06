import { buildSchema, GraphQLSchema, isObjectType } from "graphql";
import { typeDefs } from "./typeDefs";
import { resolvers } from "./resolvers";

function attachResolversToSchema(
    schema: GraphQLSchema,
    resolverMap: typeof resolvers
): GraphQLSchema {
    for (const [typeName, fieldResolvers] of Object.entries(resolverMap)) {
        const schemaType = schema.getType(typeName);
        if (!isObjectType(schemaType)) continue;

        const fields = schemaType.getFields();
        for (const [fieldName, resolverFn] of Object.entries(fieldResolvers)) {
            const field = fields[fieldName];
            if (field) {
                field.resolve = resolverFn;
            }
        }
    }
    return schema;
}

export const graphqlSchema: GraphQLSchema = attachResolversToSchema(
    buildSchema(typeDefs),
    resolvers
);
