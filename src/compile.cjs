const fs = require("fs");
const path = require("path");
const { execSync, spawn } = require("child_process");
const { z } = require("zod");
const TOML = require("smol-toml");
const { BASE_PATH } = require("../site.config.cjs");
const { Pandoc } = require("pandoc-ts");

// Hard fail at startup if pandoc binary is not available
execSync("which pandoc", { stdio: "pipe" });

const contentDir = process.env.CONTENT_DIR
  ? path.resolve(process.env.CONTENT_DIR)
  : path.join(__dirname, "../content");
const blogPostsDir = path.join(contentDir, "blog");
const templatesDir = path.join(contentDir, ".meta/templates");
const filtersDir = path.join(contentDir, ".meta/filters");
const defaultsDir = path.join(contentDir, ".meta/defaults");
const databasesDir = path.join(contentDir, ".meta/databases");
const repoRoot = path.join(__dirname, "..");

const generatedDir = process.env.GENERATED_DIR
  ? path.resolve(process.env.GENERATED_DIR)
  : path.join(__dirname, "../.generated");

const manifestPath = path.join(generatedDir, "site-manifest.json");
const sitemapPath = path.join(generatedDir, "sitemap.xml");
const dataDir = path.join(generatedDir, "pandoc-data");
const siteMetadataPath = path.join(dataDir, "site.yaml");

const pageTemplates = new Map([
  ["page", "page.yaml"],
  ["course", "course.yaml"],
]);
const postTemplates = new Map([["post", "post.yaml"]]);

const routeSchema = z
  .string()
  .min(1)
  .refine((route) => route.startsWith("/"), "route must start with /")
  .refine((route) => !route.includes(" "), "route must not contain spaces");

const blogMetadataSchema = z.object({
  title: z.string().min(1),
  date: z.string().min(1),
  tags: z.array(z.string()),
  categories: z.array(z.string()),
  updatedDate: z.string().optional(),
  readMinutes: z.coerce.number().optional(),
  excerpt: z.string().min(1),
  legacyUrl: z.string().optional(),
  image: z.string().min(1),
  template: z.enum(["post"]).optional(),
});

const pageMetadataSchema = z.object({
  title: z.string().min(1),
  route: routeSchema.optional(),
  template: z.enum(["page"]).optional(),
});

const linkSchema = z.strictObject({
  label: z.string().min(1),
  href: z.string().min(1),
  note: z.string().min(1).optional(),
});

const typeDefSchema = z.strictObject({
  key: z.string().min(1),
  label: z.string().min(1),
  icon: z.string().min(1).optional(),
});

const documentItemSchema = z.strictObject({
  category: z.string().min(1),
  title: z.string().min(1),
  image: z.string().min(1),
  description: z.string().min(1),
  tags: z.array(z.string().min(1)),
  links: z.array(linkSchema),
});

const paperBase = {
  id: z.string().min(1),
  title: z.string().min(1),
  year: z.number().int(),
  authors: z.array(z.string().min(1)).min(1),
  abstract: z.string().min(1),
  image: z.string().min(1),
  tags: z.array(z.string().min(1)),
  extras: z.array(linkSchema).optional(),
};

const paperSchema = z.discriminatedUnion("status", [
  z.strictObject({ ...paperBase, status: z.literal("Preprint"), arxiv: z.string().min(1) }),
  z.strictObject({
    ...paperBase,
    status: z.literal("Published"),
    arxiv: z.string().min(1).optional(),
    journal: z.string().min(1),
    doi: z.string().min(1),
  }),
]);

const databaseSchemas = new Map([
  [
    "config.toml",
    z.strictObject({
      variants: z.strictObject({
        blog: z.string().min(1),
        academic: z.string().min(1),
        image: z.string().min(1),
        video: z.string().min(1),
      }),
    }),
  ],
  [
    "filters.toml",
    z.strictObject({
      filters: z.array(z.string().min(1)),
    }),
  ],
  [
    "galleries.toml",
    z.strictObject({
      items: z.array(
        z.discriminatedUnion("type", [
          z.strictObject({
            type: z.literal("Image"),
            tags: z.array(z.string().min(1)),
            src: z.string().min(1),
            caption: z.string().min(1),
          }),
          z.strictObject({
            type: z.literal("Video"),
            tags: z.array(z.string().min(1)),
            url: z.string().min(1),
            caption: z.string().min(1),
          }),
        ]),
      ),
    }),
  ],
  [
    "items.toml",
    z.strictObject({
      types: z.array(typeDefSchema),
      items: z.array(documentItemSchema),
    }),
  ],
  [
    "legacy-routes.toml",
    z.strictObject({
      legacy_surface_inventory: z.strictObject({
        data_files: z.array(z.string().min(1)),
        includes: z.array(z.string().min(1)),
        layouts: z.array(z.string().min(1)),
        asset_roots: z.array(z.string().min(1)),
      }),
      mapped: z.array(
        z.strictObject({
          legacy_source: z.string().min(1),
          new_route: routeSchema,
        }),
      ),
    }),
  ],
  [
    "links.toml",
    z.strictObject({
      groups: z.array(
        z.strictObject({
          id: z.string().min(1),
          title: z.string().min(1),
          description: z.string().min(1).optional(),
          links: z.array(linkSchema),
        }),
      ),
    }),
  ],
  [
    "navigation.toml",
    z.strictObject({
      items: z.array(
        z.strictObject({
          label: z.string().min(1),
          path: z.string().min(1),
        }),
      ),
    }),
  ],
  [
    "papers.toml",
    z.strictObject({
      papers: z.array(paperSchema),
    }),
  ],
  [
    "profile.toml",
    z.strictObject({
      name: z.string().min(1),
      pronouns: z.string().min(1),
      affiliation: z.string().min(1),
      office: z.string().min(1),
      email: z.string().email(),
      avatar_text: z.string().min(1),
      links: z.array(
        z.strictObject({
          icon: z.string().min(1),
          label: z.string().min(1),
          href: z.string().min(1).optional(),
        }),
      ),
    }),
  ],
  [
    "teaching.toml",
    z.strictObject({
      events: z.array(
        z.strictObject({
          date: z.string().min(1),
          title: z.string().min(1),
          links: z.array(linkSchema),
        }),
      ),
    }),
  ],
  [
    "timeline.toml",
    z.strictObject({
      types: z.array(typeDefSchema),
      events: z.array(
        z.strictObject({
          date: z.string().min(1),
          title: z.string().min(1),
          description: z.string().min(1),
          category: z.string().min(1),
          tags: z.array(z.string().min(1)).optional(),
          links: z.array(linkSchema).optional(),
        }),
      ),
    }),
  ],
]);

const placeholderImagePaths = new Set([
  "/website/assets/images/covers/blog-placeholder.png",
  "/website/assets/images/covers/under_construction.png",
]);

function toRepoPath(filePath) {
  return path.relative(repoRoot, filePath).split(path.sep).join("/");
}

function validateMetadata(schema, filePath, metadata) {
  const parsed = schema.safeParse(metadata);
  if (!parsed.success) {
    const issueList = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`${toRepoPath(filePath)}: invalid metadata: ${issueList}`);
  }
  return parsed.data;
}

function validateDatabase(fileName, filePath, data) {
  const schema = databaseSchemas.get(fileName);
  if (!schema) {
    throw new Error(`${toRepoPath(filePath)}: no database schema registered`);
  }
  return validateMetadata(schema, filePath, data);
}

function readDatabase(fileName) {
  const filePath = path.join(databasesDir, fileName);
  return validateDatabase(fileName, filePath, TOML.parse(fs.readFileSync(filePath, "utf8")));
}

function warnPlaceholderImage(filePath, recordLabel, imagePath) {
  if (placeholderImagePaths.has(imagePath)) {
    console.warn(
      `  \x1b[33m⚠\x1b[0m  ${toRepoPath(filePath)}: ${recordLabel} uses placeholder image ${imagePath}`,
    );
  }
}

function warnDatabasePlaceholderImages(fileName, database) {
  const filePath = path.join(databasesDir, fileName);
  for (const item of database.items ?? []) {
    warnPlaceholderImage(filePath, item.title, item.image);
  }
  for (const paper of database.papers ?? []) {
    warnPlaceholderImage(filePath, paper.title, paper.image);
  }
}

// ─── Shared filters (single source of truth) ───────────────────────────────
const filtersConfigPath = path.join(databasesDir, "filters.toml");
if (!fs.existsSync(filtersConfigPath)) {
  throw new Error(
    `Shared filters config not found at ${filtersConfigPath}. Run build before compiling.`,
  );
}
let sharedFilterArgs;
try {
  const filtersConfig = TOML.parse(fs.readFileSync(filtersConfigPath, "utf8"));
  if (!Array.isArray(filtersConfig.filters)) {
    throw new Error("filters.toml must contain a 'filters' array");
  }
  if (!process.env.PANDOC_DIR) {
    throw new Error(
      `PANDOC_DIR environment variable is not set. It must point to the Pandoc configurations directory containing filters.`,
    );
  }
  sharedFilterArgs = filtersConfig.filters.map((f) => {
    const resolved = f.replace(/\$PANDOC_DIR\b|\$\{PANDOC_DIR\}/g, process.env.PANDOC_DIR);
    return resolved.endsWith(".lua") ? `--lua-filter=${resolved}` : `--filter=${resolved}`;
  });
} catch (err) {
  throw new Error(`Failed to load shared filters: ${err.message}`);
}

// Validate that no defaults file attempts to define filters (they must be global)
function assertNoDefaultsDefineFilters() {
  for (const defaultsFile of [...pageTemplates.values(), ...postTemplates.values()]) {
    const sourcePath = path.join(defaultsDir, defaultsFile);
    if (fs.existsSync(sourcePath)) {
      const content = fs.readFileSync(sourcePath, "utf8");
      if (/^filters:/m.test(content)) {
        throw new Error(
          `Defaults file ${defaultsFile} defines 'filters:'. Filters must be defined globally in content/.meta/databases/filters.toml, not per page type.`,
        );
      }
    }
  }
}
assertNoDefaultsDefineFilters();

// ASYNC PANDOC SPAWNER
function runPandocAsync(filePath, args, input, options = {}) {
  args = [...sharedFilterArgs, ...args];
  return new Promise((resolve, reject) => {
    const processEnv = { ...process.env, ...(options.env ?? {}) };
    const child = spawn("pandoc", args, { env: processEnv });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (data) => {
      stdout += data;
    });
    child.stderr.on("data", (data) => {
      stderr += data;
    });

    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`${toRepoPath(filePath)}: Pandoc compilation failed\n${stderr}`));
      } else {
        resolve(stdout);
      }
    });

    child.on("error", (err) => {
      reject(new Error(`${toRepoPath(filePath)}: Failed to start Pandoc process: ${err.message}`));
    });

    child.stdin.write(input, "utf8");
    child.stdin.end();
  });
}

async function readPandocDocumentAsync(filePath, rawContent) {
  const pandoc = new Pandoc("markdown", [{ name: "json", format: "json" }]);
  const result = await pandoc.convertAsync(rawContent);
  return JSON.parse(result.json);
}

function stringifyInlines(inlines) {
  return inlines
    .map((inline) => {
      switch (inline.t) {
        case "Str":
          return inline.c;
        case "Space":
        case "SoftBreak":
        case "LineBreak":
          return " ";
        case "Code":
          return inline.c[1];
        case "Emph":
        case "Strong":
        case "Span":
          return stringifyInlines(inline.c);
        case "Link":
        case "Image":
          return stringifyInlines(inline.c[1]);
        case "Quoted": {
          const quoteType = inline.c[0].t;
          const text = stringifyInlines(inline.c[1]);
          return quoteType === "SingleQuote" ? `‘${text}’` : `“${text}”`;
        }
        default:
          return "";
      }
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

function stringifyBlocks(blocks) {
  return blocks
    .map((block) => {
      switch (block.t) {
        case "Plain":
        case "Para":
          return stringifyInlines(block.c);
        case "Header":
          return stringifyInlines(block.c[2]);
        default:
          return "";
      }
    })
    .filter(Boolean)
    .join("\n");
}

function pandocMetaToValue(metaValue) {
  switch (metaValue.t) {
    case "MetaMap":
      return Object.fromEntries(
        Object.entries(metaValue.c).map(([key, value]) => [key, pandocMetaToValue(value)]),
      );
    case "MetaList":
      return metaValue.c.map(pandocMetaToValue);
    case "MetaBool":
    case "MetaString":
      return metaValue.c;
    case "MetaInlines":
      return stringifyInlines(metaValue.c);
    case "MetaBlocks":
      return stringifyBlocks(metaValue.c);
    default:
      throw new Error(`unsupported Pandoc metadata value ${metaValue.t}`);
  }
}

function metadataFromPandocDocument(filePath, document, required) {
  const metadata = Object.fromEntries(
    Object.entries(document.meta).map(([key, value]) => [key, pandocMetaToValue(value)]),
  );
  if (required && Object.keys(metadata).length === 0) {
    throw new Error(`${toRepoPath(filePath)}: missing required YAML frontmatter`);
  }
  return metadata;
}

function yamlScalar(value) {
  return JSON.stringify(value ?? "");
}

function writeYamlList(lines, indentation, values, writer) {
  values.forEach((value) => {
    lines.push(`${indentation}-`);
    writer(value, `${indentation}  `);
  });
}

function writeSiteMetadata() {
  const navigation = readDatabase("navigation.toml");
  const profile = readDatabase("profile.toml");

  const base = BASE_PATH;
  const lines = ["site:"];
  lines.push(`  base: ${yamlScalar(base)}`);
  lines.push("  nav:");
  writeYamlList(lines, "    ", navigation.items ?? [], (item, indentation) => {
    lines.push(`${indentation}label: ${yamlScalar(item.label)}`);
    const pathValue =
      item.path.startsWith("/") && !item.path.startsWith("//") ? `${base}${item.path}` : item.path;
    lines.push(`${indentation}path: ${yamlScalar(pathValue)}`);
  });
  lines.push("  profile:");
  for (const key of ["name", "pronouns", "affiliation", "office", "email", "avatar_text"]) {
    lines.push(`    ${key}: ${yamlScalar(profile[key])}`);
  }
  lines.push("    links:");
  writeYamlList(lines, "      ", profile.links ?? [], (link, indentation) => {
    lines.push(`${indentation}label: ${yamlScalar(link.label)}`);
    if (link.href) {
      lines.push(`${indentation}href: ${yamlScalar(link.href)}`);
    }
  });
  fs.writeFileSync(siteMetadataPath, `${lines.join("\n")}\n`, "utf8");
}

function writeDatabaseData() {
  const databaseOutputDir = path.join(dataDir, "databases");
  fs.mkdirSync(databaseOutputDir, { recursive: true });
  for (const file of fs.readdirSync(databasesDir).filter((entry) => entry.endsWith(".toml"))) {
    const source = path.join(databasesDir, file);
    const output = path.join(databaseOutputDir, `${path.basename(file, ".toml")}.json`);
    const database = validateDatabase(file, source, TOML.parse(fs.readFileSync(source, "utf8")));
    warnDatabasePlaceholderImages(file, database);
    fs.writeFileSync(output, JSON.stringify(database, null, 2), "utf8");
  }
}

function validateAllDatabases() {
  for (const file of fs.readdirSync(databasesDir).filter((entry) => entry.endsWith(".toml"))) {
    const source = path.join(databasesDir, file);
    validateDatabase(file, source, TOML.parse(fs.readFileSync(source, "utf8")));
  }
}

function writePostsData(postsMetadata) {
  fs.writeFileSync(
    path.join(dataDir, "posts.json"),
    JSON.stringify(postsMetadata, null, 2),
    "utf8",
  );
}

const manifest = { routes: [] };

function assertUniqueRoute(filePath, route) {
  const duplicate = manifest.routes.find((entry) => entry.path === route);
  if (duplicate) {
    throw new Error(
      `${toRepoPath(filePath)}: duplicate route ${route} already used by ${duplicate.source}`,
    );
  }
}

function routeEntry(filePath, route, output, type, title, template, sitemap = true) {
  assertUniqueRoute(filePath, route);
  const entry = {
    path: route,
    source: toRepoPath(filePath),
    output: toRepoPath(output),
    type,
    title,
    template,
    sitemap,
    islands: [],
  };
  manifest.routes.push(entry);
  return entry;
}

function writeResolvedDefaults() {
  if (!process.env.PANDOC_DIR) {
    throw new Error(
      `PANDOC_DIR environment variable is not set. It must point to the Pandoc configurations directory containing filters (e.g. dzackgarza/dotfiles).`,
    );
  }
  const resolvedDir = path.join(dataDir, "defaults");
  fs.mkdirSync(resolvedDir, { recursive: true });

  const allTemplates = [...pageTemplates.values(), ...postTemplates.values()];
  for (const defaultsFile of allTemplates) {
    const sourcePath = path.join(defaultsDir, defaultsFile);
    const resolvedPath = path.join(resolvedDir, defaultsFile);
    let content = fs.readFileSync(sourcePath, "utf8");
    content = content.replace(/\$PANDOC_DIR\b|\$\{PANDOC_DIR\}/g, process.env.PANDOC_DIR);
    fs.writeFileSync(resolvedPath, content, "utf8");
  }
}

function defaultsPathFor(filePath, template, templates) {
  const defaultsFile = templates.get(template);
  if (!defaultsFile) {
    throw new Error(`${toRepoPath(filePath)}: unknown template ${template}`);
  }
  return path.join(dataDir, "defaults", defaultsFile);
}

function compileWithDefaultsAsync(filePath, template, templates, rawContent) {
  return runPandocAsync(
    filePath,
    [`--defaults=${defaultsPathFor(filePath, template, templates)}`],
    rawContent,
    { env: { PANDOC_SITE_DATA_DIR: dataDir, BASE_URL: BASE_PATH } },
  );
}

const componentTypes = new Set([
  "collection",
  "papers",
  "link-group",
  "gallery-grid",
  "blog-listing",
  "media-gallery",
  "timeline",
  "collapse",
  "teaching-timeline",
  "tweet",
]);

function attrsToObject(attrs) {
  return Object.fromEntries((attrs ?? []).map(([key, value]) => [key, value]));
}

function validateComponentBlock(filePath, block) {
  if (block.t !== "Div") {
    return;
  }
  const [attr] = block.c;
  const classes = attr[1] ?? [];
  if (!classes.includes("component")) {
    return;
  }
  const attributes = attrsToObject(attr[2]);
  const componentType = attributes.type;
  if (!componentType) {
    throw new Error(`${toRepoPath(filePath)}: .component div missing type attribute`);
  }
  if (!componentTypes.has(componentType)) {
    throw new Error(`${toRepoPath(filePath)}: unknown component type: ${componentType}`);
  }
}

function walkPandocBlocks(node, visitor) {
  if (!node || typeof node !== "object") {
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      walkPandocBlocks(item, visitor);
    }
    return;
  }
  if (node.t) {
    visitor(node);
  }
  for (const key of Object.keys(node)) {
    walkPandocBlocks(node[key], visitor);
  }
}

function validateComponentDeclarations(filePath, document) {
  walkPandocBlocks(document.blocks, (block) => validateComponentBlock(filePath, block));
}

function validateCategoryTagOverlap(postsMetadata) {
  const categoryNames = new Set();
  const tags = new Set();

  const itemsPath = path.join(databasesDir, "items.toml");
  if (fs.existsSync(itemsPath)) {
    const itemsDb = readDatabase("items.toml");
    itemsDb.types.forEach((t) => {
      categoryNames.add(t.key.toLowerCase());
      categoryNames.add(t.label.toLowerCase());
    });
    itemsDb.items.forEach((item) => {
      item.tags.forEach((tag) => tags.add(tag));
    });
  }

  const papersPath = path.join(databasesDir, "papers.toml");
  if (fs.existsSync(papersPath)) {
    const papersDb = readDatabase("papers.toml");
    papersDb.papers.forEach((paper) => {
      paper.tags.forEach((tag) => tags.add(tag));
    });
  }

  postsMetadata.forEach((post) => {
    if (post.categories) {
      post.categories.forEach((cat) => categoryNames.add(cat.toLowerCase()));
    }
    if (post.tags) {
      post.tags.forEach((tag) => tags.add(tag));
    }
  });

  const overlaps = [];
  tags.forEach((tag) => {
    if (categoryNames.has(tag.toLowerCase())) {
      overlaps.push(tag);
    }
  });

  if (overlaps.length > 0) {
    throw new Error(
      `Metadata Validation Error: Tag and Category names overlap! The following tags are also defined as categories: ${overlaps.join(", ")}. Please fix your metadata (e.g. in blog posts or items.toml) so they do not overlap.`,
    );
  }
}

function generateSitemap() {
  const locations = manifest.routes
    .filter((route) => route.sitemap)
    .map((route) => `  <url><loc>${BASE_PATH}${route.path}</loc></url>`)
    .join("\n");
  fs.writeFileSync(
    sitemapPath,
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locations}\n</urlset>\n`,
    "utf8",
  );
}

function copyDirSync(src, dest) {
  const exists = fs.existsSync(src);
  const stats = exists && fs.statSync(src);
  const isDirectory = exists && stats.isDirectory();
  if (isDirectory) {
    fs.mkdirSync(dest, { recursive: true });
    fs.readdirSync(src).forEach((childItemName) => {
      if (childItemName.startsWith(".")) {
        return; // skip dotfiles and dotdirs (like .meta)
      }
      copyDirSync(path.join(src, childItemName), path.join(dest, childItemName));
    });
  } else {
    fs.copyFileSync(src, dest);
  }
}

function getRouteFromRelPath(relPath) {
  const normalized = relPath.split(path.sep).join("/");
  if (normalized === "index.md") {
    return "/";
  }
  if (normalized.endsWith("/index.md")) {
    return "/" + normalized.slice(0, -"index.md".length);
  }
  return "/" + normalized.replace(/\.md$/, "");
}

async function previewContent(fileArg) {
  if (!fileArg) {
    throw new Error("preview requires a content file");
  }
  let filePath = path.resolve(repoRoot, fileArg);
  if (!fs.existsSync(filePath)) {
    filePath = path.resolve(contentDir, fileArg);
  }
  if (!fs.existsSync(filePath) && fileArg.startsWith("content/")) {
    filePath = path.resolve(contentDir, fileArg.substring("content/".length));
  }
  const rawContent = fs.readFileSync(filePath, "utf8");
  writeDatabaseData();
  writeSiteMetadata();
  writeResolvedDefaults();
  const relPath = path.relative(contentDir, filePath);
  if (relPath.startsWith("blog/")) {
    const html = await runPandocAsync(
      filePath,
      [`--defaults=${defaultsPathFor(filePath, "post", postTemplates)}`],
      rawContent,
      { env: { PANDOC_SITE_DATA_DIR: dataDir, BASE_URL: BASE_PATH } },
    );
    process.stdout.write(html);
    return;
  }
  const document = await readPandocDocumentAsync(filePath, rawContent);
  const baseMetadata = metadataFromPandocDocument(filePath, document, false);
  const metadata = validateMetadata(pageMetadataSchema, filePath, baseMetadata);
  const isPage = metadata.template === "page";
  const template = isPage ? "page" : "course";
  const html = await runPandocAsync(
    filePath,
    [`--defaults=${defaultsPathFor(filePath, template, pageTemplates)}`],
    rawContent,
    { env: { PANDOC_SITE_DATA_DIR: dataDir, BASE_URL: BASE_PATH } },
  );
  process.stdout.write(html);
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  const cleaned = dateStr.trim().split(/\s+/)[0];
  const date = new Date(cleaned);
  if (isNaN(date.getTime())) return dateStr;

  const options = { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" };
  return date.toLocaleDateString("en-US", options);
}

function failWithPath(err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}

const compiledBlogDir = path.join(generatedDir, "blog");

async function main() {
  if (process.argv[2] === "--preview") {
    try {
      await previewContent(process.argv[3]);
    } catch (err) {
      console.error(`Error: ${err.message}`);
      process.exit(1);
    }
    process.exit(0);
  }

  // Pre-validate all databases to prevent clearing .generated on validation error
  validateAllDatabases();

  // Clear and recreate .generated
  fs.rmSync(generatedDir, { recursive: true, force: true });
  fs.mkdirSync(generatedDir, { recursive: true });

  // Copy content to .generated excluding dotfiles/dotdirectories
  copyDirSync(contentDir, generatedDir);

  // Write database files under .generated/pandoc-data
  fs.mkdirSync(dataDir, { recursive: true });
  writeDatabaseData();
  writeSiteMetadata();
  writeResolvedDefaults();

  // Walk the copied .generated directory to find all .md files
  const mdFiles = [];
  const walkDir = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkDir(full);
      } else if (entry.isFile() && entry.name.endsWith(".md") && !entry.name.startsWith("_")) {
        mdFiles.push(full);
      }
    }
  };
  walkDir(generatedDir);

  const postsMetadata = [];

  // Pass 1: Concurrently parse metadata for all markdown files
  console.info("Parsing metadata for all markdown files...");
  const parseTasks = mdFiles.map(async (filePath) => {
    const relPath = path.relative(generatedDir, filePath);
    const rawContent = fs.readFileSync(filePath, "utf8");

    if (relPath.startsWith("blog/")) {
      const slug = path.basename(filePath, ".md");
      const document = await readPandocDocumentAsync(filePath, rawContent);
      const baseMetadata = metadataFromPandocDocument(filePath, document, true);

      if (baseMetadata.readMinutes === undefined || baseMetadata.readMinutes === null) {
        const wordCount = rawContent.split(/\s+/).filter(Boolean).length;
        baseMetadata.readMinutes = Math.max(1, Math.round(wordCount / 200));
      }

      const metadata = validateMetadata(blogMetadataSchema, filePath, baseMetadata);

      if (metadata.image) {
        warnPlaceholderImage(filePath, slug, metadata.image);
      }

      const template = metadata.template ?? "post";
      const outPath = filePath.endsWith("index.md")
        ? filePath.replace(/\.md$/, ".html")
        : filePath.replace(/\.md$/, "/index.html");
      const route = `/blog/${slug}`;
      const entry = routeEntry(filePath, route, outPath, "post", metadata.title, template);
      postsMetadata.push({ ...metadata, slug });

      return {
        type: "blog",
        filePath,
        slug,
        template,
        outPath,
        entry,
        metadata,
        rawContent,
      };
    } else {
      let document;
      try {
        document = await readPandocDocumentAsync(filePath, rawContent);
      } catch (err) {
        console.info(`Skipping ${relPath} — not a page (unparseable markdown)`);
        return null;
      }

      const baseMetadata = metadataFromPandocDocument(filePath, document, false);
      const parsed = pageMetadataSchema.safeParse(baseMetadata);
      if (!parsed.success) {
        console.info(`Skipping ${relPath} — not a page (no page declaration)`);
        return null;
      }

      const metadata = parsed.data;
      validateComponentDeclarations(filePath, document);

      const isPage = metadata.template === "page";
      const template = isPage ? "page" : "course";
      const outPath = filePath.endsWith("index.md")
        ? filePath.replace(/\.md$/, ".html")
        : filePath.replace(/\.md$/, "/index.html");
      const route = getRouteFromRelPath(relPath);

      const sitemap = isPage;
      const pageType = isPage ? "page" : "static";

      routeEntry(filePath, route, outPath, pageType, metadata.title, template, sitemap);

      return {
        type: "page",
        filePath,
        relPath,
        template,
        outPath,
        metadata,
        rawContent,
      };
    }
  });

  const parsedResults = (await Promise.all(parseTasks)).filter(Boolean);

  validateCategoryTagOverlap(postsMetadata);

  postsMetadata.sort((a, b) => new Date(b.date) - new Date(a.date));

  if (!fs.existsSync(compiledBlogDir)) {
    fs.mkdirSync(compiledBlogDir, { recursive: true });
  }

  // Write posts.json early so filters during Pandoc compilation can read it
  fs.writeFileSync(
    path.join(compiledBlogDir, "posts.json"),
    JSON.stringify(postsMetadata, null, 2),
    "utf8",
  );
  writePostsData(postsMetadata);

  // Pass 2: Concurrently compile all parsed markdown files
  console.info("Compiling markdown files concurrently...");
  const compilations = parsedResults.map(async (item) => {
    if (item.type === "blog") {
      console.info(`- Compiling blog post ${item.slug} using pandoc...`);
      const formattedDate = formatDate(item.metadata.date);
      const formattedUpdatedDate = item.metadata.updatedDate
        ? formatDate(item.metadata.updatedDate)
        : "";
      const html = await runPandocAsync(
        item.filePath,
        [
          `--defaults=${defaultsPathFor(item.filePath, item.template, postTemplates)}`,
          `--toc`,
          `--metadata=pg_slug:${item.slug}`,
          `--metadata=pg_title:${item.entry.title.replace(/"/g, '\\"')}`,
          `--metadata=formattedDate:${formattedDate}`,
          `--metadata=formattedUpdatedDate:${formattedUpdatedDate}`,
        ],
        item.rawContent,
        { env: { PANDOC_SITE_DATA_DIR: dataDir, BASE_URL: BASE_PATH } },
      );
      fs.mkdirSync(path.dirname(item.outPath), { recursive: true });
      fs.writeFileSync(item.outPath, html, "utf8");
      fs.unlinkSync(item.filePath);
    } else {
      console.info(`- Compiling page ${item.relPath} using pandoc...`);
      const html = await compileWithDefaultsAsync(
        item.filePath,
        item.template,
        pageTemplates,
        item.rawContent,
      );
      fs.mkdirSync(path.dirname(item.outPath), { recursive: true });
      fs.writeFileSync(item.outPath, html, "utf8");
      fs.unlinkSync(item.filePath);
    }
  });

  await Promise.all(compilations);

  console.info(`Successfully compiled ${parsedResults.length} pages/posts!`);

  manifest.routes.sort((a, b) => a.path.localeCompare(b.path));
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
  generateSitemap();
  console.info(`Wrote site manifest to ${manifestPath}`);
}

main().catch(failWithPath);
