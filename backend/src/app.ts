import express from "express";
import { productImageDirectory } from "./services/product-images.js";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "./config/db.js";
import { auth } from "./routes/auth.js";
import { api } from "./routes/api.js";
import { omitProductPricing } from "./services/audit.js";
export const app = express();
app.disable("x-powered-by");
// Historical audit snapshots are JSON and can still contain legacy product prices.
app.set("json replacer", omitProductPricing);
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:4200" }));
app.use(express.json({ limit: "1mb" }));
app.use("/api/product-images", express.static(productImageDirectory, {
  index: false, dotfiles: "deny", immutable: true, maxAge: "1y",
}));
app.use(
  rateLimit({
    windowMs: 60000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Demasiadas solicitudes." },
  }),
);
app.get("/api/health", async (_req, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({ status: "ok", database: "PostgreSQL" });
});
app.use("/api/auth", auth);
app.use("/api", api);
app.use((_req, res) =>
  res.status(404).json({ message: "Ruta no encontrada." }),
);
app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (err instanceof ZodError) {
      res
        .status(422)
        .json({
          message: "Revise los campos del formulario.",
          errors: err.issues.map((i) => ({
            field: i.path.join("."),
            message: i.message,
          })),
        });
      return;
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      const status = err.code === "P2002" || err.code === "P2034" ? 409 : 400;
      res
        .status(status)
        .json({
          message:
            err.code === "P2002"
              ? "El código, DNI, RUC, usuario o IMEI ya está registrado."
              : err.code === "P2003"
                ? "El registro está relacionado o la referencia no existe."
                : err.code === "P2034"
                  ? "La operación compitió con otro cambio. Actualice y reintente."
                  : "La operación no cumple las restricciones de la base de datos.",
        });
      return;
    }
    const status = Number(err.status) || 500;
    if (status >= 500) console.error(err);
    res
      .status(status)
      .json({
        message:
          status >= 500
            ? "No se pudo completar la operación. Revise el servicio."
            : err.message,
      });
  },
);
