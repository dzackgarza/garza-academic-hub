const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { z } = require('zod');
const TOML = require('smol-toml');

const contentDir = path.join(__dirname, '../content');
const blogPostsDir = path.join(contentDir, 'blog');
const staticPagesDir = path.join(contentDir, 'pages');
const templatesDir = path.join(contentDir, 'templates');
const filtersDir = path.join(contentDir, 'filters');
const defaultsDir = path.join(contentDir, 'defaults');
const repoRoot = path.join(__dirname, '..');

const compiledBlogDir = path.join(__dirname, '../.generated/blog');
const compiledPagesDir = path.join(__dirname, '../.generated/pages');
const manifestPath = path.join(__dirname, '../.generated/site-manifest.json');
const sitemapPath = path.join(__dirname, '../.generated/sitemap.xml');
const dataDir = path.join(__dirname, '../.generated/pandoc-data');
const siteMetadataPath = path.join(dataDir, 'site.yaml');

const pageTemplates = new Map([['page', 'page.yaml'], ['course', 'course.yaml']]);
const postTemplates = new Map([['post', 'post.yaml']]);

const routeSchema = z
  .string()
  .min(1)
  .refine((route) => route.startsWith('/'), 'route must start with /')
  .refine((route) => !route.includes(' '), 'route must not contain spaces');

const blogMetadataSchema = z.object({
  title: z.string().min(1),
  date: z.string().min(1),
  tags: z.array(z.string()),
  categories: z.array(z.string()),
  updatedDate: z.string().optional(),
  readMinutes: z.coerce.number().optional(),
  excerpt: z.string().min(1),
  legacyUrl: z.string().optional(),
  image: z.string().optional(),
  template: z.enum(['post']).optional(),
});

const pageMetadataSchema = z.object({
  title: z.string().min(1),
  route: routeSchema.optional(),
  template: z.enum(['page']).optional(),
});

function toRepoPath(filePath) {
  return path.relative(repoRoot, filePath).split(path.sep).join('/');
}

function validateMetadata(schema, filePath, metadata) {
  const parsed = schema.safeParse(metadata);
  if (!parsed.success) {
    const issueList = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new Error(`${toRepoPath(filePath)}: invalid metadata: ${issueList}`);
  }
  return parsed.data;
}

// ASYNC PANDOC SPAWNER
function runPandocAsync(filePath, args, input, options = {}) {
  return new Promise((resolve, reject) => {
    const processEnv = { ...process.env, ...(options.env ?? {}) };
    const child = spawn('pandoc', args, { env: processEnv });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => { stdout += data; });
    child.stderr.on('data', (data) => { stderr += data; });

    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`${toRepoPath(filePath)}: Pandoc compilation failed\n${stderr}`));
      } else {
        resolve(stdout);
      }
    });

    child.on('error', (err) => {
      reject(new Error(`${toRepoPath(filePath)}: Failed to start Pandoc process: ${err.message}`));
    });

    child.stdin.write(input, 'utf8');
    child.stdin.end();
  });
}

async function readPandocDocumentAsync(filePath, rawContent) {
  const json = await runPandocAsync(filePath, ['--from=markdown', '--to=json'], rawContent);
  return JSON.parse(json);
}

function stringifyInlines(inlines) {
  return inlines
    .map((inline) => {
      switch (inline.t) {
        case 'Str':
          return inline.c;
        case 'Space':
        case 'SoftBreak':
        case 'LineBreak':
          return ' ';
        case 'Code':
          return inline.c[1];
        case 'Emph':
        case 'Strong':
        case 'Span':
          return stringifyInlines(inline.c);
        case 'Link':
        case 'Image':
          return stringifyInlines(inline.c[1]);
        case 'Quoted': {
          const quoteType = inline.c[0].t;
          const text = stringifyInlines(inline.c[1]);
          return quoteType === 'SingleQuote' ? `‘${text}’` : `“${text}”`;
        }
        default:
          return '';
      }
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

function stringifyBlocks(blocks) {
  return blocks
    .map((block) => {
      switch (block.t) {
        case 'Plain':
        case 'Para':
          return stringifyInlines(block.c);
        case 'Header':
          return stringifyInlines(block.c[2]);
        default:
          return '';
      }
    })
    .filter(Boolean)
    .join('\n');
}

function pandocMetaToValue(metaValue) {
  switch (metaValue.t) {
    case 'MetaMap':
      return Object.fromEntries(
        Object.entries(metaValue.c).map(([key, value]) => [
          key,
          pandocMetaToValue(value),
        ]),
      );
    case 'MetaList':
      return metaValue.c.map(pandocMetaToValue);
    case 'MetaBool':
    case 'MetaString':
      return metaValue.c;
    case 'MetaInlines':
      return stringifyInlines(metaValue.c);
    case 'MetaBlocks':
      return stringifyBlocks(metaValue.c);
    default:
      throw new Error(`unsupported Pandoc metadata value ${metaValue.t}`);
  }
}

function metadataFromPandocDocument(filePath, document, required) {
  const metadata = Object.fromEntries(
    Object.entries(document.meta).map(([key, value]) => [
      key,
      pandocMetaToValue(value),
    ]),
  );
  if (required && Object.keys(metadata).length === 0) {
    throw new Error(`${toRepoPath(filePath)}: missing required YAML frontmatter`);
  }
  return metadata;
}

function yamlScalar(value) {
  return JSON.stringify(value ?? '');
}

function writeYamlList(lines, indentation, values, writer) {
  values.forEach((value) => {
    lines.push(`${indentation}-`);
    writer(value, `${indentation}  `);
  });
}

function writeSiteMetadata() {
  const navigation = TOML.parse(
    fs.readFileSync(path.join(contentDir, 'databases/navigation.toml'), 'utf8'),
  );
  const profile = TOML.parse(
    fs.readFileSync(path.join(contentDir, 'databases/profile.toml'), 'utf8'),
  );

  const base = process.env.BASE_URL ?? '';
  const lines = ['site:'];
  lines.push(`  base: ${yamlScalar(base)}`);
  lines.push('  nav:');
  writeYamlList(lines, '    ', navigation.items ?? [], (item, indentation) => {
    lines.push(`${indentation}label: ${yamlScalar(item.label)}`);
    const pathValue = item.path.startsWith('/') && !item.path.startsWith('//')
      ? `${base}${item.path}`
      : item.path;
    lines.push(`${indentation}path: ${yamlScalar(pathValue)}`);
  });
  lines.push('  profile:');
  for (const key of ['name', 'pronouns', 'affiliation', 'office', 'email', 'avatar_text']) {
    lines.push(`    ${key}: ${yamlScalar(profile[key])}`);
  }
  lines.push('    links:');
  writeYamlList(lines, '      ', profile.links ?? [], (link, indentation) => {
    lines.push(`${indentation}label: ${yamlScalar(link.label)}`);
    if (link.href) {
      lines.push(`${indentation}href: ${yamlScalar(link.href)}`);
    }
  });
  fs.writeFileSync(siteMetadataPath, `${lines.join('\n')}\n`, 'utf8');
}

function writeDatabaseData() {
  const databaseOutputDir = path.join(dataDir, 'databases');
  fs.mkdirSync(databaseOutputDir, { recursive: true });
  for (const file of fs
    .readdirSync(path.join(contentDir, 'databases'))
    .filter((entry) => entry.endsWith('.toml'))) {
    const source = path.join(contentDir, 'databases', file);
    const output = path.join(databaseOutputDir, `${path.basename(file, '.toml')}.json`);
    fs.writeFileSync(
      output,
      JSON.stringify(TOML.parse(fs.readFileSync(source, 'utf8')), null, 2),
      'utf8',
    );
  }
}

function writePostsData(postsMetadata) {
  fs.writeFileSync(
    path.join(dataDir, 'posts.json'),
    JSON.stringify(postsMetadata, null, 2),
    'utf8',
  );
}

const manifest = { routes: [] };

function assertNoComponentPlaceholders(filePath, html) {
  if (/<div[^>]*\bclass="[^"]*\bcomponent\b[^"]*"/.test(html)) {
    throw new Error(
      `${toRepoPath(filePath)}: component slot survived Pandoc filter rendering`,
    );
  }
}

function assertUniqueRoute(filePath, route) {
  const duplicate = manifest.routes.find((entry) => entry.path === route);
  if (duplicate) {
    throw new Error(
      `${toRepoPath(filePath)}: duplicate route ${route} already used by ${duplicate.source}`,
    );
  }
}

function routeEntry(filePath, route, output, type, title, template) {
  assertUniqueRoute(filePath, route);
  const entry = {
    path: route,
    source: toRepoPath(filePath),
    output: toRepoPath(output),
    type,
    title,
    template,
    sitemap: true,
    islands: [],
  };
  manifest.routes.push(entry);
  return entry;
}

function defaultsPathFor(filePath, template, templates) {
  const defaultsFile = templates.get(template);
  if (!defaultsFile) {
    throw new Error(`${toRepoPath(filePath)}: unknown template ${template}`);
  }
  return path.join(defaultsDir, defaultsFile);
}

function compileWithDefaultsAsync(filePath, template, templates, rawContent) {
  return runPandocAsync(
    filePath,
    [`--defaults=${defaultsPathFor(filePath, template, templates)}`],
    rawContent,
    { env: { PANDOC_SITE_DATA_DIR: dataDir, BASE_URL: process.env.BASE_URL ?? '' } },
  );
}

const componentTypes = new Set([
  'collection',
  'link-group',
  'gallery-grid',
  'blog-listing',
  'media-gallery',
  'timeline',
  'collapse',
  'teaching-timeline',
  'tweet',
]);

function attrsToObject(attrs) {
  return Object.fromEntries((attrs ?? []).map(([key, value]) => [key, value]));
}

function validateComponentBlock(filePath, block) {
  if (block.t !== 'Div') {
    return;
  }
  const [attr] = block.c;
  const classes = attr[1] ?? [];
  if (!classes.includes('component')) {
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
  if (!node || typeof node !== 'object') {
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

  const itemsPath = path.join(contentDir, 'databases/items.toml');
  if (fs.existsSync(itemsPath)) {
    const itemsDb = TOML.parse(fs.readFileSync(itemsPath, 'utf8'));
    if (itemsDb.types) {
      itemsDb.types.forEach((t) => {
        if (t.key) categoryNames.add(t.key.toLowerCase());
        if (t.label) categoryNames.add(t.label.toLowerCase());
      });
    }
    if (itemsDb.items) {
      itemsDb.items.forEach((item) => {
        if (item.tags) {
          item.tags.forEach((tag) => tags.add(tag));
        }
      });
    }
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
      `Metadata Validation Error: Tag and Category names overlap! The following tags are also defined as categories: ${overlaps.join(', ')}. Please fix your metadata (e.g. in blog posts or items.toml) so they do not overlap.`,
    );
  }
}

function generateSitemap() {
  const locations = manifest.routes
    .filter((route) => route.sitemap)
    .map((route) => `  <url><loc>${route.path}</loc></url>`)
    .join('\n');
  fs.writeFileSync(
    sitemapPath,
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locations}\n</urlset>\n`,
    'utf8',
  );
}

async function previewContent(fileArg) {
  if (!fileArg) {
    throw new Error('preview requires a content file');
  }
  const filePath = path.resolve(repoRoot, fileArg);
  const rawContent = fs.readFileSync(filePath, 'utf8');
  writeDatabaseData();
  writeSiteMetadata();
  if (filePath.startsWith(blogPostsDir)) {
    const html = await runPandocAsync(filePath, [`--defaults=${defaultsPathFor(filePath, 'post', postTemplates)}`], rawContent);
    process.stdout.write(html);
    return;
  }
  const document = await readPandocDocumentAsync(filePath, rawContent);
  const metadata = validateMetadata(
    pageMetadataSchema,
    filePath,
    metadataFromPandocDocument(filePath, document, true),
  );
  const html = await runPandocAsync(
    filePath,
    [`--defaults=${defaultsPathFor(filePath, metadata.template ?? 'page', pageTemplates)}`],
    rawContent,
  );
  process.stdout.write(html);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const cleaned = dateStr.trim().split(/\s+/)[0];
  const date = new Date(cleaned);
  if (isNaN(date.getTime())) return dateStr;

  const options = { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' };
  return date.toLocaleDateString('en-US', options);
}

async function prepareBlogEntry(file, postsMetadata) {
  const slug = path.basename(file, '.md');
  const filePath = path.join(blogPostsDir, file);
  const rawContent = fs.readFileSync(filePath, 'utf8');
  const document = await readPandocDocumentAsync(filePath, rawContent);
  const baseMetadata = metadataFromPandocDocument(filePath, document, true);

  if (baseMetadata.readMinutes === undefined || baseMetadata.readMinutes === null) {
    const wordCount = rawContent.split(/\s+/).filter(Boolean).length;
    baseMetadata.readMinutes = Math.max(1, Math.round(wordCount / 200));
  }

  const metadata = validateMetadata(
    blogMetadataSchema,
    filePath,
    baseMetadata,
  );

  const DEFAULT_POST_IMAGE = '/website/assets/images/covers/blog-placeholder.png';
  if (!metadata.image) {
    metadata.image = DEFAULT_POST_IMAGE;
  }
  if (metadata.image === DEFAULT_POST_IMAGE) {
    console.warn(`  \x1b[33m⚠\x1b[0m  ${path.relative(repoRoot, filePath)}: image is the default placeholder — replace with a real square cover image`);
  }

  const template = metadata.template ?? 'post';
  const output = path.join(compiledBlogDir, `${slug}.html`);
  const entry = routeEntry(
    filePath,
    `/blog/${slug}`,
    output,
    'post',
    metadata.title,
    template,
  );
  postsMetadata.push({ ...metadata, slug });
  return { slug, filePath, rawContent, output, template, entry, metadata };
}

async function preparePageEntry(file) {
  const slug = path.basename(file, '.md');
  const filePath = path.join(staticPagesDir, file);
  const rawContent = fs.readFileSync(filePath, 'utf8');
  const document = await readPandocDocumentAsync(filePath, rawContent);
  const metadata = validateMetadata(
    pageMetadataSchema,
    filePath,
    metadataFromPandocDocument(filePath, document, true),
  );
  validateComponentDeclarations(filePath, document);
  const route = metadata.route ?? (slug === 'home' ? '/' : `/${slug}`);
  const template = metadata.template ?? 'page';
  const output = path.join(compiledPagesDir, `${slug}.html`);
  const entry = routeEntry(filePath, route, output, 'page', metadata.title, template);
  return { slug, filePath, rawContent, output, template, entry };
}

function failWithPath(err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}

// MAIN CONCURRENT RUNNER
async function main() {
  if (process.argv[2] === '--preview') {
    try {
      await previewContent(process.argv[3]);
    } catch (err) {
      console.error(`Error: ${err.message}`);
      process.exit(1);
    }
    process.exit(0);
  }

  const blogFiles = fs.readdirSync(blogPostsDir).filter((file) => file.endsWith('.md') && !file.startsWith('_'));
  const postsMetadata = [];
  const pageFiles = fs.readdirSync(staticPagesDir).filter((file) => file.endsWith('.md') && !file.startsWith('_'));

  let blogEntries;
  let pageEntries;
  try {
    // Concurrent parsing of metadata
    blogEntries = await Promise.all(blogFiles.map((file) => prepareBlogEntry(file, postsMetadata)));
    pageEntries = await Promise.all(pageFiles.map(preparePageEntry));
    validateCategoryTagOverlap(postsMetadata);
  } catch (err) {
    failWithPath(err);
  }

  if (!fs.existsSync(compiledBlogDir)) {
    fs.mkdirSync(compiledBlogDir, { recursive: true });
  }
  if (!fs.existsSync(compiledPagesDir)) {
    fs.mkdirSync(compiledPagesDir, { recursive: true });
  }
  fs.mkdirSync(dataDir, { recursive: true });
  writeDatabaseData();
  writeSiteMetadata();

  // Concurrent compilation of blog posts
  console.log('Compiling blog posts concurrently...');
  const blogCompilations = blogFiles.map(async (file) => {
    const blogEntry = blogEntries.find((entry) => entry.slug === path.basename(file, '.md'));
    try {
      console.log(`- Compiling blog post ${blogEntry.slug} using pandoc...`);
      const formattedDate = formatDate(blogEntry.metadata.date);
      const formattedUpdatedDate = blogEntry.metadata.updatedDate ? formatDate(blogEntry.metadata.updatedDate) : '';
      const html = await runPandocAsync(
        blogEntry.filePath,
        [
          `--defaults=${defaultsPathFor(blogEntry.filePath, blogEntry.template, postTemplates)}`,
          `--toc`,
          `--metadata=pg_slug:${blogEntry.slug}`,
          `--metadata=pg_title:${blogEntry.entry.title.replace(/"/g, '\\"')}`,
          `--metadata=formattedDate:${formattedDate}`,
          `--metadata=formattedUpdatedDate:${formattedUpdatedDate}`,
        ],
        blogEntry.rawContent,
        { env: { PANDOC_SITE_DATA_DIR: dataDir, BASE_URL: process.env.BASE_URL ?? '' } },
      );
      fs.writeFileSync(blogEntry.output, html, 'utf8');
    } catch (err) {
      failWithPath(err);
    }
  });

  await Promise.all(blogCompilations);

  postsMetadata.sort((a, b) => new Date(b.date) - new Date(a.date));
  fs.writeFileSync(
    path.join(compiledBlogDir, 'posts.json'),
    JSON.stringify(postsMetadata, null, 2),
    'utf8',
  );
  console.log(
    `Successfully compiled ${postsMetadata.length} blog posts to ${compiledBlogDir}/!\n`,
  );

  writePostsData(postsMetadata);

  // Concurrent compilation of static pages
  console.log('Compiling static pages concurrently...');
  const pageCompilations = pageFiles.map(async (file) => {
    const pageEntry = pageEntries.find((entry) => entry.slug === path.basename(file, '.md'));
    try {
      console.log(`- Compiling static page ${pageEntry.slug} using pandoc...`);
      const html = await compileWithDefaultsAsync(
        pageEntry.filePath,
        pageEntry.template,
        pageTemplates,
        pageEntry.rawContent,
      );
      assertNoComponentPlaceholders(pageEntry.filePath, html);
      fs.writeFileSync(pageEntry.output, html, 'utf8');
    } catch (err) {
      failWithPath(err);
    }
  });

  await Promise.all(pageCompilations);

  console.log(
    `Successfully compiled ${pageFiles.length} static pages to ${compiledPagesDir}/!`,
  );

  // Compile any other markdown files under content/ (e.g. courses/)
  const walkDir = (dir) => {
    let results = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory() && entry.name !== 'pages' && entry.name !== 'blog' && entry.name !== 'databases' && entry.name !== 'defaults' && entry.name !== 'filters' && entry.name !== 'public' && entry.name !== 'templates' && !entry.name.startsWith('.')) {
        results = results.concat(walkDir(full));
      } else if (entry.isFile() && entry.name.endsWith('.md') && !entry.name.startsWith('_')) {
        results.push(full);
      }
    }
    return results;
  };

  const contentMdFiles = walkDir(contentDir);
  const compilableFiles = [];
  const skippedFiles = [];
  for (const filePath of contentMdFiles) {
    const rawContent = fs.readFileSync(filePath, 'utf8');
    try {
      const document = await readPandocDocumentAsync(filePath, rawContent);
      const baseMetadata = metadataFromPandocDocument(filePath, document, false);
      validateMetadata(pageMetadataSchema, filePath, baseMetadata);
      compilableFiles.push(filePath);
    } catch {
      skippedFiles.push(path.relative(contentDir, filePath));
    }
  }

  if (skippedFiles.length > 0) {
    console.log(`Skipping ${skippedFiles.length} non-page .md file(s) (invalid page metadata):`);
    skippedFiles.forEach((f) => console.log(`  - ${f}`));
  }

  if (compilableFiles.length > 0) {
    console.log('Compiling additional content files concurrently...');
    const contentCompilations = compilableFiles.map(async (filePath) => {
      const relPath = path.relative(contentDir, filePath);
      const outPath = path.join(repoRoot, '.generated', relPath.replace(/\.md$/, '.html'));
      const outDir = path.dirname(outPath);
      fs.mkdirSync(outDir, { recursive: true });
      const rawContent = fs.readFileSync(filePath, 'utf8');
      const html = await runPandocAsync(
        filePath,
        [`--defaults=${defaultsPathFor(filePath, 'course', pageTemplates)}`],
        rawContent,
      );
      fs.writeFileSync(outPath, html, 'utf8');

      // Register as a route for link checking (not an assemble-managed page)
      const route = '/' + relPath.replace(/\.md$/, '');
      manifest.routes.push({
        path: route,
        source: toRepoPath(filePath),
        output: toRepoPath(outPath),
        type: 'static',
        title: relPath,
        template: 'course',
        sitemap: false,
        islands: [],
      });
    });
    await Promise.all(contentCompilations);
    console.log(`Successfully compiled ${compilableFiles.length} additional content files!`);
  }

  manifest.routes.sort((a, b) => a.path.localeCompare(b.path));
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  generateSitemap();
  console.log(`Wrote site manifest to ${manifestPath}`);
}

main().catch(failWithPath);
