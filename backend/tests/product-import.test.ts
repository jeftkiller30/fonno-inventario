import assert from "node:assert/strict";
import { test } from "node:test";
import ExcelJS from "exceljs";
import { productImportTemplate, readProductImportRows } from "../src/services/product-import.js";

async function fixture() {
  const template = await productImportTemplate();
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(Uint8Array.from(template).buffer);
  const sheet = book.getWorksheet("Productos")!;
  const read = async () => readProductImportRows(Buffer.from(await book.xlsx.writeBuffer()));
  return { sheet, read };
}

test("Importación Excel conserva códigos e IMEI con ceros iniciales", async () => {
  const { sheet, read } = await fixture();
  assert.equal(sheet.getCell("A1").numFmt, "@");
  assert.equal(sheet.getCell("J1").numFmt, "@");
  await assert.rejects(read(), /no contiene productos/);
  sheet.getCell("A4").value = "00025";
  sheet.getCell("C4").value = "Celular";
  sheet.getCell("D4").value = "Samsung";
  sheet.getCell("J4").value = "000780000000001";
  sheet.getCell("K4").value = "000780000000002";
  const [row] = await read();
  assert.equal(row.number, 4);
  assert.deepEqual([row.code, row.initialImei, row.initialImei2], ["00025", "000780000000001", "000780000000002"]);
});

test("Importación Excel señala la fila de un código, IMEI o fórmula inválidos", async () => {
  const { sheet, read } = await fixture();
  sheet.getCell("A2").value = "ACC-1";
  sheet.getCell("J2").value = "000780000000001";
  sheet.getCell("A3").value = "ACC-1";
  await assert.rejects(read(), /Fila 3.*código.*repetido/);
  sheet.getCell("A3").value = "ACC-2";
  sheet.getCell("K3").value = "000780000000001";
  await assert.rejects(read(), /Fila 3.*IMEI.*repetido/);
  sheet.getCell("K3").value = { formula: "1+1", result: 2 };
  await assert.rejects(read(), /Fila 3.*sin fórmulas/);
});
