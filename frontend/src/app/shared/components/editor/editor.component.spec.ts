import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CssSelector,
  SelectorMatcher,
  parseTemplate,
  TmplAstElement,
  TmplAstIfBlock,
  TmplAstForLoopBlock,
  TmplAstNode,
} from "@angular/compiler";
import { verifyComponentFiles } from "../../../../../tests/helpers/component-contract";
test("src/app/shared/components/editor/editor.component.ts: conserva HTML y SCSS externos", () =>
  verifyComponentFiles("src/app/shared/components/editor/editor.component.ts"));

// Angular selects value accessors at compile time. A dynamic [type] does
// not select the checkbox/number accessor, even when the DOM looks correct.
for (const type of ["checkbox", "number"]) {
  test(`editor: Angular selecciona el adaptador de valores ${type}`, () => {
    const template = readFileSync(
      "src/app/shared/components/editor/editor.component.html",
      "utf8",
    );
    const parsed = parseTemplate(template, "editor.component.html");
    assert.equal(parsed.errors, null);
    const elements: TmplAstElement[] = [];
    function visit(nodes: TmplAstNode[]) {
      for (const node of nodes) {
        if (node instanceof TmplAstElement) {
          elements.push(node);
          visit(node.children);
        } else if (node instanceof TmplAstForLoopBlock) {
          visit(node.children);
        } else if (node instanceof TmplAstIfBlock) {
          for (const branch of node.branches) visit(branch.children);
        }
      }
    }
    visit(parsed.nodes);
    const matcher = new SelectorMatcher();
    matcher.addSelectables(
      CssSelector.parse(`input[type=${type}][formControlName]`),
    );
    const matches = elements.filter((element) => {
      const selector = new CssSelector();
      selector.setElement(element.name);
      for (const attr of element.attributes)
        selector.addAttribute(attr.name, attr.value);
      for (const input of element.inputs) selector.addAttribute(input.name, "");
      return matcher.match(selector, () => {});
    });
    assert.equal(matches.length, 1, `Falta el control nativo de tipo ${type}`);
  });
}
