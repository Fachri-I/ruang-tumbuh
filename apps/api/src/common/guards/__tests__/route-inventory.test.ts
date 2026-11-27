import fs from "node:fs";
import path from "node:path";
import * as ts from "typescript";
import { describe, expect, it } from "vitest";

const HTTP_METHOD_DECORATORS = new Set([
  "Get",
  "Post",
  "Put",
  "Patch",
  "Delete",
  "Options",
  "Head",
  "All",
]);

function decoratorName(decorator: ts.Decorator): string {
  const expression = decorator.expression;
  const target = ts.isCallExpression(expression)
    ? expression.expression
    : expression;

  if (ts.isIdentifier(target)) {
    return target.text;
  }

  return target.getText().split(".").pop() ?? target.getText();
}

function decoratorsOf(node: ts.Node): string[] {
  if (!ts.canHaveDecorators(node)) {
    return [];
  }

  return (ts.getDecorators(node) ?? []).map(decoratorName);
}

function controllerFiles(directory: string): string[] {
  if (!fs.existsSync(directory)) {
    return [];
  }

  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return controllerFiles(fullPath);
    }
    return entry.isFile() && entry.name.endsWith(".controller.ts")
      ? [fullPath]
      : [];
  });
}

function unguardedRoutes(file: string): string[] {
  const source = fs.readFileSync(file, "utf8");
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const unguarded: string[] = [];

  for (const statement of sourceFile.statements) {
    if (!ts.isClassDeclaration(statement) || !statement.name) {
      continue;
    }

    const classDecorators = decoratorsOf(statement);
    if (!classDecorators.includes("Controller")) {
      continue;
    }

    for (const member of statement.members) {
      if (!ts.isMethodDeclaration(member) || !member.name) {
        continue;
      }

      const methodDecorators = decoratorsOf(member);
      const hasHttpMethod = methodDecorators.some((name) =>
        HTTP_METHOD_DECORATORS.has(name),
      );

      if (!hasHttpMethod) {
        continue;
      }

      const explicitAccess = [...classDecorators, ...methodDecorators].some(
        (name) => name === "Public" || name === "Roles",
      );

      if (!explicitAccess) {
        unguarded.push(
          `${path.basename(file)}:${statement.name.text}.${member.name.getText(sourceFile)}`,
        );
      }
    }
  }

  return unguarded;
}

describe("inventaris rute (S-08)", () => {
  it("setiap rute punya @Public() atau @Roles() eksplisit", () => {
    const modulesDirectory = path.resolve(process.cwd(), "src/modules");
    const files = controllerFiles(modulesDirectory);

    expect(files.length).toBeGreaterThan(0);

    const unguarded = files.flatMap(unguardedRoutes);
    expect(unguarded).toEqual([]);
  });
});
