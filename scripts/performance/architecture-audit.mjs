import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import ts from "typescript";

const root = process.cwd();
const modules = new Map();
const sourceRoots = ["app", "components", "hooks", "lib"];
const normalize = (file) => file.replaceAll("\\", "/");

function inspect(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      inspect(file);
      continue;
    }
    if (!/\.tsx?$/.test(file)) continue;
    const code = fs.readFileSync(file, "utf8");
    const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
    const directives = ast.statements
      .filter(ts.isExpressionStatement)
      .map((node) => node.expression.text);
    const imports = [];
    const hooks = new Set();
    function visit(node) {
      if (
        ts.isExportDeclaration(node) &&
        node.moduleSpecifier &&
        !node.isTypeOnly
      ) {
        const typesOnly =
          node.exportClause &&
          ts.isNamedExports(node.exportClause) &&
          node.exportClause.elements.every((value) => value.isTypeOnly);
        if (!typesOnly) imports.push(node.moduleSpecifier.text);
      }
      if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly) {
        const bindings = node.importClause?.namedBindings;
        const typesOnly =
          bindings &&
          ts.isNamedImports(bindings) &&
          !node.importClause?.name &&
          bindings.elements.every((value) => value.isTypeOnly);
        if (!typesOnly) imports.push(node.moduleSpecifier.text);
      }
      if (ts.isCallExpression(node)) {
        if (
          node.expression.kind === ts.SyntaxKind.ImportKeyword &&
          ts.isStringLiteral(node.arguments[0])
        )
          imports.push(node.arguments[0].text);
        const name = node.expression.getText(ast);
        if (/^(React\.)?use[A-Z]/.test(name)) hooks.add(name);
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
    modules.set(normalize(file), {
      file: normalize(file),
      client: directives.includes("use client"),
      action: directives.includes("use server"),
      serverOnly: imports.includes("server-only"),
      hooks: [...hooks],
      imports,
    });
  }
}
for (const directory of sourceRoots) inspect(directory);

function resolve(from, specifier) {
  const base = specifier.startsWith("@/")
    ? specifier.slice(2)
    : specifier.startsWith(".")
      ? path.join(path.dirname(from), specifier)
      : null;
  if (!base) return;
  return [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}/index.ts`,
    `${base}/index.tsx`,
  ]
    .map(normalize)
    .find((file) => modules.has(file));
}
const clientReachable = new Set();
const violations = [];
function walkClient(file, chain = []) {
  if (clientReachable.has(file)) return;
  const entry = modules.get(file);
  if (entry.action) return; // Next emits an authorized Server Action reference.
  clientReachable.add(file);
  if (entry.serverOnly) violations.push([...chain, file]);
  for (const specifier of entry.imports) {
    const child = resolve(file, specifier);
    if (child) walkClient(child, [...chain, file]);
  }
}
const clients = [...modules.values()].filter((entry) => entry.client);
for (const entry of clients) walkClient(entry.file);

function bundleMetrics(directory) {
  const manifestPath = path.join(directory, "app-build-manifest.json");
  if (!fs.existsSync(manifestPath)) return null;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")).pages;
  const routes = {
    "/": ["/layout", "/page"],
    "/dashboard": ["/layout", "/(root)/layout", "/(root)/dashboard/page"],
    "/documents": ["/layout", "/(root)/layout", "/(root)/[type]/page"],
    "/shared-by-me": ["/layout", "/(root)/layout", "/(root)/shared-by-me/page"],
  };
  return Object.fromEntries(
    Object.entries(routes).map(([route, entries]) => {
      const files = [
        ...new Set(entries.flatMap((entry) => manifest[entry] || [])),
      ].filter((file) => file.endsWith(".js"));
      const sizes = files.map((file) => {
        const bytes = fs.readFileSync(path.join(directory, file));
        return { file, bytes: bytes.length, gzipBytes: gzipSync(bytes).length };
      });
      return [
        route,
        {
          bytes: sizes.reduce((sum, file) => sum + file.bytes, 0),
          gzipBytes: sizes.reduce((sum, file) => sum + file.gzipBytes, 0),
          files: sizes,
        },
      ];
    }),
  );
}

const buildDirectory = process.argv[2] || ".next";
const report = JSON.stringify(
  {
    sourceFiles: modules.size,
    clientDirectives: clients.length,
    clientReachableModules: clientReachable.size,
    serverOnlyViolations: violations,
    clients,
    bundles: bundleMetrics(path.resolve(root, buildDirectory)),
  },
  null,
  2,
);
if (process.argv[3]) fs.writeFileSync(process.argv[3], `${report}\n`);
else console.log(report);
if (violations.length) process.exitCode = 1;
