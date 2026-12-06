import { Router } from "express";
import { z } from "zod";
import { authorize } from "../middlewares/auth.js";
import { stockOutWrite } from "../services/access.js";
import { createStockOut, listStockOuts, listStockOutUnits, lookupStockOutUnit } from "../services/stock-outs.js";

const recordId = z.string().trim().min(1).max(100);
const lookup = z.object({
  locationId: recordId,
  imei: z.string().trim().regex(/^\d{15}$/, "Ingresa un IMEI de 15 dígitos."),
});
const externalReference = z.string().trim().max(120).optional();
const registration = z.union([
  lookup.extend({ unitId: recordId, externalReference }).strict(),
  z.object({
    locationId: recordId,
    productId: recordId,
    quantity: z.number().int().min(1).max(10000),
    externalReference,
  }).strict(),
]);
const pagination = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
const history = pagination.extend({ locationId: z.string().trim().max(100).optional() });
const units = pagination.extend({ locationId: recordId, productId: recordId });

export const stockOuts = Router();
stockOuts.get("/", authorize("inventory:read"), async (req, res) => {
  res.json(await listStockOuts(req.actor, history.parse(req.query)));
});
stockOuts.get("/lookup", authorize(stockOutWrite), async (req, res) => {
  res.json(await lookupStockOutUnit(req.actor, lookup.parse(req.query)));
});
stockOuts.get("/units", authorize(stockOutWrite), async (req, res) => {
  res.json(await listStockOutUnits(req.actor, units.parse(req.query)));
});
stockOuts.post("/", authorize(stockOutWrite), async (req, res) => {
  res.status(201).json(await createStockOut(req.actor, registration.parse(req.body)));
});
