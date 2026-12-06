import "reflect-metadata";
import express, { Request, Response } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { router } from "./route";
import { graphqlHandler } from "./graphql/handler";
import { globalErrorHandler } from "./lib/error/error.handler";

export function createApp() {
    const app = express();
    app.use(cors({ origin: true, credentials: true }));
    app.use(express.json());
    app.use(cookieParser());

    app.all("/graphql", graphqlHandler);
    app.use("/api", router);

    app.post("/", (req: Request, res: Response) => {
        console.log(req.body);
        res.send("OK");
    });

    app.use(globalErrorHandler);
    return app;
}
