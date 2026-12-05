import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import ts from "typescript";

test("pages sharing the session-aware header never force static rendering", () => {
  const violations = [];
  function check(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) { check(path); continue; }
      if (entry.name !== "page.tsx") continue;
      const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      for (const statement of source.statements) {
        if (!ts.isVariableStatement(statement) || !statement.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
        for (const declaration of statement.declarationList.declarations) {
          if (declaration.name.getText(source) === "dynamic" && declaration.initializer && ts.isStringLiteral(declaration.initializer) && declaration.initializer.text === "force-static") violations.push(path);
        }
      }
    }
  }
  check(fileURLToPath(new URL("../app", import.meta.url)));
  assert.deepEqual(violations, [], "Static pages discard cookies needed by the shared signed-in header and private pages.");
});

test("server pages do not pass browser event handlers to HTML elements", () => {
  const violations = [];
  function check(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) { check(path); continue; }
      if (entry.name !== "page.tsx") continue;
      const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      if (source.statements.some(s => ts.isExpressionStatement(s) && ts.isStringLiteral(s.expression) && s.expression.text === "use client")) continue;
      function visit(node) {
        if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && /^[a-z]/.test(node.tagName.getText(source))) {
          for (const prop of node.attributes.properties) {
            if (ts.isJsxAttribute(prop) && /^on[A-Z]/.test(prop.name.getText(source))) {
              violations.push(`${path}: ${prop.name.getText(source)} requires a client component`);
            }
          }
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
  }
  check(fileURLToPath(new URL("../app", import.meta.url)));
  assert.deepEqual(violations, []);
});
